#!/usr/bin/env bash
set -euo pipefail
build_image() {
  for attempt in 1 2 3; do
    if docker build --pull -t scholark-ci .; then return 0; fi
    echo "Docker build attempt $attempt failed; retrying after transient registry/network error..."
    sleep $((attempt * 12))
  done
  return 1
}
build_image
docker run -d --name scholark-ci-run -e PORT=10000 -e SCHOLARK_AI_LIVE=0 -e SCHOLARK_TEST_MODE=1 -p 127.0.0.1:10000:10000 scholark-ci
for i in {1..60}; do
  if curl --fail --silent http://127.0.0.1:10000/api/health >/dev/null; then exit 0; fi
  sleep 1
done
docker logs scholark-ci-run
exit 1
