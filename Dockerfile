FROM node:22-alpine AS content
WORKDIR /site

# Generated pages and search indexes are excluded from the build context.
# Always rebuild them from the retained source data inside this stage.
COPY seo.config.json index.html 404.html _headers ./
COPY scripts ./scripts
COPY dsa ./dsa
COPY content ./content
COPY learn/sw.js learn/manifest.webmanifest ./learn/
RUN node --check dsa/app/app.js \
    && node scripts/build-static.mjs \
    && node scripts/check-static.mjs

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=content /site/dist/ /usr/share/nginx/html/
COPY docker-entrypoint.sh /usr/local/bin/getpath-entrypoint
# Accept Windows checkouts while keeping the container entrypoint executable.
RUN sed -i 's/\r$//' /usr/local/bin/getpath-entrypoint \
    && chmod +x /usr/local/bin/getpath-entrypoint \
    && /usr/local/bin/getpath-entrypoint nginx -t

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O - http://127.0.0.1/release.json | grep -q '"status":[[:space:]]*"ready"' || exit 1
ENTRYPOINT ["/usr/local/bin/getpath-entrypoint"]
CMD ["nginx", "-g", "daemon off;"]
