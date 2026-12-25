# RoadxBot — Engineering Overview

## Project purpose

The repository describes a WhatsApp automation and IndiaMART CRM integration system for handling customer conversations, lead qualification and follow-up workflows.

## Components confirmed in the repository

- Express application entry point (`index.js`)
- MongoDB connection and lead model
- WhatsApp messaging service
- AI conversation engine
- Company configuration and media storage services
- Lead gateway and admin routes
- Follow-up and session-timeout schedulers
- Queue/worker services using BullMQ and Redis
- React dashboard build included in the Docker workflow

## High-level flow

```text
WhatsApp / IndiaMART events
          |
          v
Express routes and webhook handling
          |
          v
Conversation and lead-processing services
          |
          +---- MongoDB (leads and application data)
          |
          +---- AI engine
          |
          +---- Redis / BullMQ workers
          |
          v
WhatsApp responses and admin dashboard
```

This is a conceptual view based on the entry point, package dependencies and project README. Confirm exact event names and service boundaries in source before presenting them as implementation details.

## Local / container setup

The repository documents Docker Compose as its production-oriented startup path:

```bash
docker compose up -d --build
```

The Dockerfile uses separate stages for backend production dependencies and dashboard asset compilation, then runs the final Node.js image as the non-root `node` user.

## Required environment variables

The startup validator requires:

- `MONGO_URI`
- `WHATSAPP_TOKEN`
- `VERIFY_TOKEN`
- `GEMINI_API_KEY`
- `APP_SECRET`
- `INDIAMART_SECRET`
- `ADMIN_USER`
- `ADMIN_PASS`
- `WHATSAPP_PHONE_ID` or `PHONE_NUMBER_ID`

Additional variables have defaults or are used by other services. Check `config/envCheck.js` and the service modules for the complete current configuration.

## Interview preparation

Be prepared to explain webhook signature verification, idempotency and duplicate-event handling, queue retries, Redis availability, session expiry, secret rotation, admin authentication, structured logging and graceful failure of external APIs.

## Verification note

The package currently uses a placeholder `npm test` script. Do not claim automated test coverage from that script. The repository contains separate test files, but their execution and current pass status must be verified independently.
