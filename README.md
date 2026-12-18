# Slotly

A resource scheduling application for shared workspaces. The first release displays a daily schedule, with room filtering and date navigation.

## Getting started

Use a supported Node.js version for Angular 22 (22.22.3+, 24.15.0+, or 26.x within the corresponding major release).

```sh
npm ci
npm start
```

Open http://localhost:4200.

## Checks

```sh
npm run build
npm test -- --watch=false
```

## Current scope

The initial schedule uses fictional local data. A resource has a capacity and description; a booking belongs to one resource and uses a calendar date and minutes from midnight in the workspace's local time. No server, sign-in, booking editing, recurrence or cross-time-zone conversion is implemented yet.

## Next milestone

Add a typed booking form and test overlap rules before introducing a persistence layer.
