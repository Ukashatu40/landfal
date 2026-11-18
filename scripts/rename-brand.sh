#!/usr/bin/env bash
# Rename the product everywhere in one go.
#   scripts/rename-brand.sh "New Name"            # preview only (default)
#   scripts/rename-brand.sh "New Name" --apply    # write the changes
#
# Replaces the display name ("Landfall") and the lowercase slug ("landfall",
# used in package names, the compose project and Docker image names).
set -euo pipefail

OLD_NAME="Landfall"
OLD_SLUG="landfall"
NEW_NAME="${1:?usage: rename-brand.sh \"New Name\" [--apply]}"
APPLY="${2:-}"
NEW_SLUG="$(echo "$NEW_NAME" | tr '[:upper:]' '[:lower:]' | tr -cs 'a-z0-9' '-' | sed 's/^-//; s/-$//')"

cd "$(dirname "$0")/.."

FILES=$(grep -rIl --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.next --exclude-dir=dist \
  --exclude=package-lock.json --exclude=rename-brand.sh -e "$OLD_NAME" -e "$OLD_SLUG" . || true)

echo "Renaming: \"$OLD_NAME\" -> \"$NEW_NAME\"   ($OLD_SLUG -> $NEW_SLUG)"
echo "$FILES" | sed 's/^/  /'

if [[ "$APPLY" != "--apply" ]]; then
  echo; echo "Preview only. Re-run with --apply to write these changes."; exit 0
fi

for f in $FILES; do
  sed -i.bak -e "s/$OLD_NAME/$NEW_NAME/g" -e "s/$OLD_SLUG/$NEW_SLUG/g" "$f" && rm -f "$f.bak"
done
# Lockfiles carry the package names too.
sed -i.bak "s/\"$OLD_SLUG-api\"/\"$NEW_SLUG-api\"/g" api/package-lock.json && rm -f api/package-lock.json.bak
sed -i.bak "s/\"$OLD_SLUG-web\"/\"$NEW_SLUG-web\"/g" web/package-lock.json && rm -f web/package-lock.json.bak
echo "Done. Also update: supportEmail in web/src/config/brand.ts, EMAIL_FROM in api/.env, and the logo mark if you want a new one."
