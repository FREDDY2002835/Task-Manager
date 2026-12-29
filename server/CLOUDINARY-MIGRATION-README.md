# TaskFlow Cloudinary migration

This working copy changes avatar, chat attachment, and diary photo uploads to Cloudinary while retaining the existing API routes and signed `/api/media/chat/:filename` links.

## Important safety notes

- Do not commit or upload `.env`.
- Do not commit `uploads/` or `private/`; both remain ignored by `.gitignore`.
- Keep a backup of MongoDB and the original `uploads/` and `private/` folders before migration.
- Existing local media must be migrated before deploying the new backend. Render's filesystem is not a permanent store.
- Existing media that is missing from the local folders is reported and left unchanged by the migration script.

## 1. Install the dependency

From this `server` directory, run:

```bash
npm install
```

This installs the Cloudinary SDK declared in `package.json` and updates `package-lock.json`.

## 2. Configure local environment variables

Copy `.env.example` to `.env` and fill in:

- `MONGO_URI`
- `JWT_SECRET` (keep the same value currently used by the app so existing signed links remain verifiable)
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

Never put these values in source control.

## 3. Migrate existing local media

With the original local `uploads/avatars/` and `private/chat/` folders present, run:

```bash
npm run migrate:uploads
```

The script uploads legacy avatars as normal Cloudinary images and chat/diary files as authenticated Cloudinary assets. It updates MongoDB with the Cloudinary identifiers and URLs. It does not delete the original local files.

Review the console output. Resolve any `MISSING LOCAL FILE` messages before deploying if those files are still referenced by users.

## 4. Deploy environment variables on Render

Set the same variables in the Render service's Environment settings. Use the same `JWT_SECRET` as the existing deployment if you need old signed links to keep working. Set `MONGO_URI` to the Atlas connection string and add the three Cloudinary credentials.

The service start command remains:

```bash
npm start
```

## 5. Verify before removing local copies

Test avatar replacement, group chat image/video/audio attachments, private messages, diary photos, deletion of each media type, and playback/seeking for videos. Keep the original local folders and a database backup until those tests pass.

## Notes

- Chat and diary assets are uploaded with Cloudinary delivery type `authenticated`; the backend redirects a valid existing signed media link to a short-lived Cloudinary private-download URL.
- Avatars remain publicly deliverable profile images, as they were before.
- The migration preserves the old local-file read/delete fallback for legacy records that have not yet been migrated.
- This is a code migration, not a guarantee of unlimited free usage. Cloudinary and Render free-tier limits still apply.
