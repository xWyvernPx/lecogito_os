---
title: "How we built user behavior analysis with multi-modal LLMs"
description: "5 not-so-easy steps to integrating Gemini 2.5 Flash into your analytics pipeline."
date: 2025-11-28
author: "James Hawkins"
category: "Grimoires"
tags: ["llm", "analytics", "gemini", "architecture"]
thumbnail: "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?q=80&w=400&auto=format&fit=crop"
readTime: "12 min"
serieId: "system-arch-patterns"
---

# Multi-modal Analytics

The next frontier of data is not just numbers, but actions and intent captured via vision and text.

## Technical Architecture

We used Gemini 2.5 Flash to process session replays.

### Data Ingestion Pipeline

How we moved gigabytes of video data into the model.

### Inference and Feedback Loops

Mapping LLM outputs to structured SQL data.

## Challenges Faced

Working with multi-modal models at scale presents unique engineering problems around latency, cost, and data privacy.

## Results

After integrating the pipeline, we saw a 40% reduction in the time to identify user drop-off patterns compared to traditional funnel analysis.

## Conclusion

Multi-modal LLMs are a powerful tool for analytics, but they require careful architecture to scale effectively.
