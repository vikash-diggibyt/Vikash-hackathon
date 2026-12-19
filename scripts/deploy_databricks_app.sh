#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_NAME="${DATABRICKS_APP_NAME:-vikash-hackathon}"
SOURCE_PATH="${DATABRICKS_SOURCE_PATH:-/Workspace/Users/vikash.kumar@diggibyte.com/returns-desk}"
STAGE_DIR="${STAGE_DIR:-/tmp/returns-desk-deploy}"
PROFILE_ARGS=()

if [[ -n "${DATABRICKS_CONFIG_PROFILE:-}" ]]; then
  PROFILE_ARGS=(--profile "${DATABRICKS_CONFIG_PROFILE}")
fi

if [[ -z "${DATABRICKS_HOST:-}" && -z "${DATABRICKS_CONFIG_PROFILE:-}" ]]; then
  echo "Set DATABRICKS_HOST plus DATABRICKS_TOKEN, or DATABRICKS_CONFIG_PROFILE." >&2
  exit 1
fi

echo "Building React frontend"
npm --prefix "${ROOT_DIR}/frontend" ci
npm --prefix "${ROOT_DIR}/frontend" run build

echo "Staging deployable source"
rm -rf "${STAGE_DIR}"
mkdir -p "${STAGE_DIR}"
rsync -a \
  --exclude '.venv/' \
  --exclude 'frontend/node_modules/' \
  --exclude '__pycache__/' \
  --exclude '.git/' \
  --exclude '.github/' \
  --exclude '*.db' \
  --exclude '.DS_Store' \
  --exclude '.env' \
  "${ROOT_DIR}/" "${STAGE_DIR}/"

echo "Syncing source to ${SOURCE_PATH}"
databricks workspace delete "${SOURCE_PATH}" --recursive "${PROFILE_ARGS[@]}" 2>/dev/null || true
databricks workspace mkdirs "${SOURCE_PATH}" "${PROFILE_ARGS[@]}"
databricks workspace import-dir "${STAGE_DIR}" "${SOURCE_PATH}" --overwrite "${PROFILE_ARGS[@]}"

echo "Deploying Databricks App ${APP_NAME}"
databricks apps deploy "${APP_NAME}" \
  --source-code-path "${SOURCE_PATH}" \
  "${PROFILE_ARGS[@]}"

echo "Waiting for app to become RUNNING"
for _ in $(seq 1 30); do
  STATE="$(databricks apps get "${APP_NAME}" "${PROFILE_ARGS[@]}" -o json | python3 -c 'import json,sys; print(json.load(sys.stdin).get("app_status",{}).get("state",""))')"
  echo "App state: ${STATE}"
  if [[ "${STATE}" == "RUNNING" ]]; then
    databricks apps get "${APP_NAME}" "${PROFILE_ARGS[@]}" -o json | python3 -c 'import json,sys; data=json.load(sys.stdin); print(data.get("url",""))'
    exit 0
  fi
  sleep 10
done

echo "App did not reach RUNNING in time." >&2
databricks apps get "${APP_NAME}" "${PROFILE_ARGS[@]}"
exit 1
