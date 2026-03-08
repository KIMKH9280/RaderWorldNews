# Global News Radar — Article Collection & Event Ingestion Design

This document proposes a concrete improvement plan for the **news ingestion and event creation logic** so the product behaves like a **world event radar**, not a raw article feed. It does not redesign the UI.

---

## 1. Diagnosis of the Current Logic

### Current flow (as implemented)

```
GDELT DOC 2.0 (query=world, maxrecords=50)
    → normalize (title, source, url, date, description)
    → resolveLocation (exact coords | locationHint lookup | continent fallback)
    → assignContinent, mapCategory (keyword count)
    → deduplicate (source + normalized title)
    → push new events to cache + WebSocket
```

### What works today

- Single provider (GDELT), simple polling (60s).
- Normalized candidate shape; continent/category exist; geoConfidence exists but is underused in UI.
- Dedup prevents exact same (source + title) from appearing twice.
- Summary service already picks 1–3 “related” events by category/continent/time/word overlap and can generate a 2–4 sentence AI summary for the detail panel.

### What is weak

- **One broad query** (`world`) → high noise, low signal; no prioritization of event types.
- **Article = event** → no clustering; the same real-world event appears as many map points.
- **Location** → GDELT DOC often does not return lat/lng or locationHint; we fall back to continent center by round-robin, so many events share the same continent pin.
- **Category** → keyword counting is brittle (e.g. “strike” in “lightning strike” vs labour strike).
- **Dedup** → article-level (source + title); different outlets covering the same event all appear.
- **Filtering** → none; every article that passes normalization becomes an event.
- **Detail panel** → “related” is other events in cache by similarity, not “articles that are about this same event”; summary is event-centric but input is not event-clustered.

---

## 2. Problems with `query=world`

- **Too broad**: “world” matches almost any article that mentions the word or is tagged globally → sports, entertainment, lifestyle, opinion, low-impact local stories.
- **No structure**: One query cannot express “prioritize conflict, disaster, diplomacy, economy”.
- **Low discriminative power**: Important breaking news competes equally with filler.
- **API limits**: With maxrecords=50, a single broad query fills the slot with a random mix of relevance.

**Conclusion**: Replace single `query=world` with a **multi-query, event-domain-focused strategy** and optional **post-fetch filtering** so that high-signal event types are over-represented and noise is dropped.

---

## 3. Recommended Collection Strategy

### 3.1 Multi-query strategy (GDELT DOC 2.0)

Run **multiple queries per poll**, each targeting an event domain. Merge and deduplicate by URL (or title+source) before passing to the rest of the pipeline.

Suggested query set (examples; tune per GDELT’s actual behavior):

| Priority | Query / theme              | Purpose                          |
|----------|----------------------------|----------------------------------|
| High     | `international conflict OR military attack OR ceasefire` | Geopolitical, conflict          |
| High     | `natural disaster OR earthquake OR flood OR hurricane`  | Disasters                       |
| High     | `diplomacy OR summit OR UN OR NATO`                      | Diplomacy, multilateral         |
| Medium   | `central bank OR interest rate OR recession OR trade war` | Economy                        |
| Medium   | `protest OR demonstration OR coup`                       | Civil/political unrest          |
| Medium   | `cyber attack OR hack OR ransomware`                    | Cyber incidents                 |
| Lower    | `election OR vote OR parliament`                         | Politics                        |
| Lower    | `AI regulation OR tech policy`                           | Technology policy               |

- **Per-query cap**: e.g. 15–25 records per query so total raw articles per cycle stay bounded (e.g. 80–120).
- **Deduplication**: Merge by `url` (or normalized title+source) so the same article from one query does not create multiple candidates.

### 3.2 Optional: secondary source (NewsAPI)

- If you have a NewsAPI key, add a second provider that runs **targeted queries** (e.g. “world news”, “breaking”, “international”) with `language=en`, `sortBy=publishedAt`, and a short time window.
- Merge GDELT + NewsAPI candidates by URL/title before normalization so the pipeline stays single-stream.

### 3.3 Polling and quotas

- Keep one poll every 60s (or 45s) for “radar” feel.
- Each poll: run N queries (e.g. 6–8), merge, URL-dedup, then apply **filtering** (see below) and pass the remainder to **event extraction** (normalize → location → category → **event clustering** → event-level dedup → score → cache/WebSocket).

---

## 4. Recommended Event Clustering Logic

**Goal**: Many articles → fewer **events**. One event = one map point + one detail panel with 1–3 related **articles** and one AI summary.

### 4.1 When do two articles refer to the same event?

Treat two articles as **same event** if they are about the same real-world occurrence, not just similar topics. Use:

- **Temporal proximity**: e.g. both within 24–48 hours (configurable).
- **Location overlap**: same primary country/region or same continent if country is missing.
- **Topic/entity overlap**: same category; shared important terms (names, places, event type); optional NER (person, org, location) overlap.
- **Source diversity**: prefer clustering articles from different sources (stronger signal that it’s one real event).

### 4.2 Clustering algorithm (practical, no ML required for v1)

1. **Input**: List of enriched candidates (each has title, source, url, time, category, continent, lat/lng, geoConfidence).
2. **Sort** by time (newest first).
3. **For each candidate** (in order):
   - Try to assign it to an **existing cluster** (event):
     - Same **category**.
     - Time within **T** hours (e.g. 24 or 48).
     - **Location match**: same country code, or same continent if both geoConfidence is weak.
     - **Title/summary similarity** above threshold (e.g. Jaccard on word tokens, or shared 3–4 word n-grams for “event phrase”).
   - If a matching cluster exists, **append article to that cluster** (keep event lat/lng as cluster centroid or first-article location; keep best title or most recent).
   - If none, **create a new event** (new cluster) with this article as the first member.
4. **Event representation**:
   - **Event id**: stable (e.g. derived from cluster seed article id or hash of (category, date, primary_country)).
   - **Event title**: e.g. title of the “best” article in the cluster (e.g. most recent, or from highest-tier source).
   - **Event lat/lng**: primary location (see location section).
   - **Event category**: from cluster (majority or seed).
   - **Event.articles**: array of 1–3 (or more) article refs (title, source, url, time) for the detail panel.

### 4.3 Event-level deduplication

- **Dedup key**: event fingerprint = f(category, date bucket (e.g. day), primary country or continent, normalized “event phrase” from title).
- So the **seen set** is event fingerprints, not article fingerprints. New articles that merge into an existing event do not create a new event; they only add to that event’s articles list (and can be chosen for “related articles” in the panel).

---

## 5. Recommended Filtering / Scoring Model

### 5.1 Exclude (hard filters)

- **Language**: if detectable, keep only English (or your target language) for now.
- **Minimum length**: title length ≥ 20 chars (avoid stub/placeholder).
- **Blocklist**: domains or sources known to be non-news (e.g. pure aggregators, social), or keywords in title that indicate entertainment/lifestyle (e.g. “recipe”, “celebrity gossip”) — keep list small and maintainable.
- **Duplicate URL**: already in cache or in this batch → drop.

### 5.2 Score (soft rank; use for “do we show this?” and ordering)

Score each **candidate** (or each **event** after clustering) so you can:

- **Drop** below a threshold (e.g. score &lt; 0.2).
- **Order** events for cache/display (e.g. show top 100 by score).

Suggested dimensions (tunable weights):

- **Urgency**: category in [Conflict, Disaster] → +0.3; keyword “breaking”, “just in” → +0.1.
- **International relevance**: multiple country names or “international”, “global” → +0.2.
- **Source tier**: tier-1 wire (Reuters, AP, AFP, BBC) → +0.2; known quality outlets → +0.1.
- **Recency**: published in last 2h → +0.2; last 6h → +0.1.
- **Location strength**: geoConfidence = exact → +0.1; approximate → +0.05.
- **Noise penalty**: many generic words, very long title → small negative.

Implement as a **scoring function** that returns 0–1; then:

- **Quick version**: threshold at 0.25, no ranking.
- **Mid version**: threshold + sort events by score before pushing to cache.
- **Advanced**: score per article, then aggregate to event score (e.g. max or weighted sum of article scores).

---

## 6. Recommended Location and Category Improvements

### 6.1 Location logic

- **Extract from text**:  
  - Prefer GDELT/NewsAPI fields if they expose country or lat/lng.  
  - Otherwise, use a **country/city keyword list** (e.g. country names + capitals) and scan title + description; first strong match wins → set **primary country** and use that country’s capital or centroid for lat/lng.
- **Confidence**:
  - **exact**: API or parser gave lat/lng.
  - **inferred**: country/city resolved from text via lookup table.
  - **continent-fallback**: only continent known (e.g. from keyword or default by category/source); use continent center.
- **UI**: Use `geoConfidence` to optionally dim or label pins (e.g. “Approximate” in tooltip); do not change layout.

### 6.2 Category logic

- **Keep** the five categories: Politics, Economy, Conflict, Disaster, Technology.
- **Improve** assignment:
  - **Keyword scoring**: keep keyword sets but use **weighted score** (e.g. “war”, “invasion” count more than “policy” for Conflict) and pick category with highest score; if tie or all zero, use Politics.
  - **Conflict vs Disaster**: add negative keywords (e.g. “earthquake”, “flood” → prefer Disaster over Conflict when both match).
  - **Optional (later)**: one call per article to an LLM for category (e.g. “one of Politics, Economy, Conflict, Disaster, Technology”) and cache by title hash to save cost.

---

## 7. Recommended Detail Panel Article Selection Logic

**Goal**: For one selected **event** (which may have many articles in its cluster), choose the **best 1–3 articles** to show and generate one **2–4 sentence AI summary**.

### 7.1 Choosing 1–3 articles for the event

- **Input**: Event’s article list (from clustering).
- **Selection**:
  1. **Diversity**: Prefer different sources (e.g. 1 wire + 1 regional + 1 analysis).
  2. **Recency**: Prefer newer.
  3. **Quality**: Prefer tier-1 sources; prefer longer, coherent description.
- **Output**: Ordered list of 1–3 articles (title, source, url, time). Expose as e.g. `event.relatedArticles` or re-use existing “related” concept but backed by **cluster articles** instead of “other events in cache”.

### 7.2 AI summary (2–4 sentences)

- **Input**: Event title + category + location + the 1–3 selected article titles and (if available) short descriptions/snippets.
- **Prompt**: Ask for a concise, neutral, factual operational summary: what happened, why it matters, whether it’s ongoing. No speculation. 2–4 sentences.
- **Caching**: Already in place by event id; keep it.
- **No long body**: Do not fetch or display full article body in the panel; links only.

---

## 8. Suggested Implementation Roadmap

### Stage 1 — Quick improvement (1–2 days)

- **Multi-query GDELT**: Replace single `query=world` with 4–6 targeted queries (e.g. conflict, disaster, economy, diplomacy, protest, cyber). Merge by URL; cap total per cycle.
- **Post-fetch filter**: Minimum title length; optional blocklist of 5–10 noise keywords in title.
- **Scoring stub**: Add a simple score (e.g. category weight + recency) and **threshold** (e.g. &lt; 0.2 drop); keep article→event 1:1.
- **Location**: Enrich GDELT response with a **country-in-title** pass (e.g. list of country names + capitals); set `locationName` and lat/lng from first match; set `geoConfidence: 'inferred'` or `'exact'` when from API.

**Result**: Fewer junk articles, slightly better location, same 1 article = 1 event.

### Stage 2 — Mid-level (3–5 days)

- **Event clustering**: Implement time + category + location + title-similarity clustering. One event = one map point; event holds array of articles.
- **Event-level dedup**: Fingerprint by (category, date bucket, primary country/continent, normalized title phrase); merge new articles into existing events when they match.
- **Scoring**: Full scoring model; drop low-score candidates; sort events by score before cache/WebSocket.
- **Detail panel**: For selected event, choose 1–3 articles from **that event’s cluster** (source diversity + recency); summary service takes event + these articles as input.

**Result**: Map shows events, not raw articles; detail panel shows real “related articles” for the same event and a synthesized summary.

### Stage 3 — Advanced (1–2 weeks)

- **Location**: Country/city extraction from text (larger lookup or NER); primary + secondary countries; expose `relatedLocations` from extraction or from event countries.
- **Category**: Weighted keywords + conflict/disaster disambiguation; optional LLM fallback for edge cases.
- **Second provider**: NewsAPI (or similar) with targeted queries; merge into same pipeline and event clustering.
- **Monitoring**: Metrics (events per cycle, articles per event, score distribution, drop rate) and logging for tuning.

---

## 9. Example Pseudo-Pipeline

```
// —— Per poll cycle (e.g. every 60s) ——

queries = [
  "international conflict OR military attack OR ceasefire",
  "natural disaster OR earthquake OR flood OR hurricane",
  "central bank OR interest rate OR trade war",
  "protest OR demonstration OR coup",
  "cyber attack OR ransomware",
  "election OR parliament OR diplomacy"
]

rawArticles = []
for q in queries:
  batch = gdelt.fetch(query=q, maxrecords=20)
  rawArticles.push(...batch)

// URL-dedup
rawArticles = dedupeByUrl(rawArticles)

// Normalize to candidates
candidates = rawArticles.map(normalize).filter(hasTitle)

// Hard filter
candidates = candidates.filter(c => titleLength(c) >= 20 && !isBlocklisted(c))

// Enrich: location (with country-from-text), category (weighted), continent
enriched = candidates.map(c => enrich(c))

// Score and drop low
enriched = enriched.filter(c => score(c) >= 0.25)

// Cluster into events (time + category + location + title similarity)
events = clusterIntoEvents(enriched, existingEvents, seenEventFingerprints)

// Event-level dedup: merge into existing events when fingerprint matches
events = mergeIntoExistingEvents(events, recentCache, seenEventFingerprints)

// Sort by event score (e.g. max article score, or recency)
events = events.sort(byScoreDesc)

// Append new/updated events to cache; trim cache to MAX_RECENT_EVENTS
recentCache = updateCache(recentCache, events)
broadcastNewEvents(events)
```

---

## 10. Summary Table

| Area                | Current                         | Recommended                                              |
|---------------------|----------------------------------|----------------------------------------------------------|
| **Collection**      | Single query `world`, 50 items   | Multi-query (6–8), event-domain focused; URL-merge       |
| **Event model**     | 1 article = 1 event             | Cluster by time/category/location/similarity → 1 event  |
| **Dedup**           | Article (source + title)        | Event fingerprint; articles merge into existing events  |
| **Filtering**       | None                            | Min length, blocklist, score threshold                  |
| **Scoring**         | None                            | Urgency, recency, source tier, location strength         |
| **Location**        | Coords / hint / continent       | + country-from-text; explicit confidence                 |
| **Category**        | Keyword count                   | Weighted keywords; conflict/disaster disambiguation      |
| **Detail panel**    | Related = other events in cache | Related = 1–3 articles from same event cluster + summary|

This keeps the existing Global News Radar UI and concept while making ingestion and eventing suitable for a real-time, event-oriented world radar.
