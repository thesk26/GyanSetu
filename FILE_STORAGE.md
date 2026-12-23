# File Storage

Development file storage uses `server/uploads` or `FILE_STORAGE_PATH`.

The directory is not exposed as static content. Files are served only through authenticated, authorization-checked view/download endpoints. Filenames are randomized and original names are retained as metadata.

Allowed MIME types are PDF, PNG, JPEG, plain text, and DOCX. The maximum file size defaults to 20 MB and is configurable with `MAX_FILE_SIZE_BYTES`.

Uploads are represented by `MaterialFile` database records with provider, MIME type, byte size, and SHA-256 checksum.

Cloud uploads are implemented through Firebase Admin in `server/src/services/firebaseStorageService.js`. Set `FIREBASE_STORAGE_BUCKET=gyansetu-ce934.firebasestorage.app` and a supported Firebase Admin credential to enable new Firebase uploads.

Existing local uploads remain in place and are not moved automatically. Run `npm run storage:migrate:dry-run` for inspection, then `npm run storage:migrate` only after the owner approves live migration. The migration verifies objects and updates database references only after successful upload verification.
