#!/bin/sh
set -eu

site_root=/usr/share/nginx/html
for asset in release.json dsa/index.html dsa/app/app.js \
    dsa/data/catalog.json dsa/data/fullstack.json dsa/data/topic-tree.json \
    dsa/data/python-syllabus.json dsa/data/search-manifest.json \
    dsa/data/search-documents.json learn/index.html learn/read/index.html \
    learn/search/index.html learn/books.json learn/library-index.json; do
    if [ ! -s "$site_root/$asset" ]; then
        printf 'Getpath: missing generated file %s. Rebuild the image using the repository Dockerfile and check that no volume replaces %s.\n' "$asset" "$site_root" >&2
        exit 1
    fi
done

if ! grep -q '"status":[[:space:]]*"ready"' "$site_root/release.json"; then
    printf 'Getpath: the generated release is incomplete. Rebuild the Docker image.\n' >&2
    exit 1
fi

# Keep the official nginx initialization and signal handling.
exec /docker-entrypoint.sh "$@"
