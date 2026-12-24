---
id: "0001"
title: Architecture
description: "What the project is, the parts it is made of and how they fit together. Start here."
createdAt: 2026-12-22T21:14:21Z
updatedAt: 2026-12-24T07:29:23Z
---

# Architecture

claude-lens is going to be a tool that runs on your own computer, beside Claude Code, and shows what your sessions do and cost: their context, their tokens and their cost over time, live and as a history.

This document describes only what is built. The rest is planned in the [design study](../study/S0001-product-architecture-and-roadmap.md), and each part joins this document with the change that builds it.

## The parts

The code is a TypeScript monorepo, in which every folder in `packages/` is a package of its own. There is one so far: `packages/server`, the backend. It cannot be started yet. It holds one calculation, what an API call costs, and nothing uses it outside its tests.

[Workspace and checks](0004-workspace-and-checks.md) explains how the packages are built and tested.

## How the server is organized

The code of the server is divided first by topic and then by layer. The linter enforces both, and [Import boundaries](0004-workspace-and-checks.md#import-boundaries) gives the exact rules.

A **topic** is what a piece of code is about, and each has a folder of its own in `packages/server/src/`. A topic uses another one only through what that topic hands out on purpose, and topics never depend on each other in a circle.

Inside a topic, code that answers requests, applies the rules of the product or stores data belongs to a **layer**. Each layer uses the one below it: a controller answers a request and calls a service, a service applies the rules and calls a repository, and only a repository reaches the stored data. Code that does none of this, such as a plain calculation, belongs to no layer, and every layer may use it.

The only topic so far is `pricing`. It has no layers, because it only calculates.

## What a call costs

The topic `pricing` works out two figures for one API call: its BITE and its cost.

BITE stands for Base Input Token Equivalent. The kinds of token have different prices: a model charges more for a token that it writes than for one that it reads, and less for one that it reads from the cache. BITE therefore weights each token by its price relative to the model's base input price, which is the price of a token of uncached input, and adds the results up. A call with a BITE of 3,600 costs as much as 3,600 tokens of uncached input would. This makes calls comparable whatever their model.

The cost follows from it: it is the BITE multiplied by the model's base input price. The following diagram shows what goes into each figure.

```mermaid
flowchart LR
    tokens["Token counts of the call, by kind"] --> bite["pricing weights the tokens and adds them up: BITE"]
    ratios["Price ratios of the model"] --> bite
    bite --> cost["pricing multiplies the two: cost of the call"]
    base["Base input price of the model"] --> cost
```

The ratios differ between models, so the calculation takes them as input together with the base price and holds no price of its own. The cost covers tokens only. A charge that comes without tokens, such as the one for a web search, is not in it.
