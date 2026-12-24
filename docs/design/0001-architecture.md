---
id: "0001"
title: Architecture
description: "What the project is, the parts it is made of and how they fit together. Start here."
createdAt: 2026-12-22T21:14:21Z
updatedAt: 2026-12-24T08:05:47Z
---

# Architecture

claude-lens is going to be a tool that runs on your own computer, beside Claude Code, and shows what your sessions do and cost: their context, their tokens and their cost over time, live and as a history.

This document describes only what is built. The rest is planned in the [design study](../study/S0001-product-architecture-and-roadmap.md), and each part joins this document with the change that builds it.

## The parts

The code is a TypeScript monorepo, in which every folder in `packages/` is a package of its own. There is one so far: `packages/server`, the backend. It cannot be started yet. It holds the prices of Claude's models and works out what an API call costs, and nothing uses it outside its tests.

[Workspace and checks](0004-workspace-and-checks.md) explains how the packages are built and tested.

## How the server is organized

The code of the server is divided first by topic and then by layer. The linter enforces both, and [Import boundaries](0004-workspace-and-checks.md#import-boundaries) gives the exact rules.

A **topic** is what a piece of code is about, and each has a folder of its own in `packages/server/src/`. A topic uses another one only through what that topic hands out on purpose, and topics never depend on each other in a circle.

Inside a topic, code that answers requests, applies the rules of the product or stores data belongs to a **layer**. Each layer uses the one below it: a controller answers a request and calls a service, a service applies the rules and calls a repository, and only a repository reaches the stored data. Code that does none of this, such as a plain calculation, belongs to no layer, and every layer may use it.

The only topic so far is `pricing`. It has no layers, because it only calculates, from the call it is given and from a catalog that is part of the code.

## What a call costs

The topic `pricing` works out two figures for one API call. Its **BITE**, the Base Input Token Equivalent, weights each token by its price relative to the model's base input price, which makes calls comparable whatever their model. Its cost is the BITE multiplied by that base price. The prices come from a catalog of Claude's models that is part of the code and dates each price, so that a call gets the price of its own time. A call whose price the catalog does not know is reported and never guessed. [Pricing](0005-pricing.md) explains the figures, the catalog and the lookup.
