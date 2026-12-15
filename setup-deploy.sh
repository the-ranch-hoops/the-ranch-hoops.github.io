#!/bin/bash
# One-time: makes a "github-deployer" Google account that GitHub uses to deploy the alert code,
# deploys once now, then prints the key to paste into GitHub. Run in Cloud Shell from ~/mvyb-hoops.
set -e
P=mvyb-hoops
SA=github-deployer@$P.iam.gserviceaccount.com
gcloud config set project $P >/dev/null
gcloud iam service-accounts describe $SA >/dev/null 2>&1 || gcloud iam service-accounts create github-deployer --display-name "GitHub deploys (MVYB Hoops alerts)"
for R in firebase.admin cloudfunctions.admin run.admin iam.serviceAccountUser artifactregistry.admin cloudbuild.builds.editor cloudscheduler.admin eventarc.admin serviceusage.serviceUsageConsumer firebaserules.admin; do
  gcloud projects add-iam-policy-binding $P --member "serviceAccount:$SA" --role "roles/$R" --condition=None >/dev/null && echo "  ok: $R"
done
echo; echo "Deploying the latest alert code now..."
(cd functions && npm install --no-audit --no-fund >/dev/null) && npx --yes firebase-tools deploy --only functions --project $P --force
rm -f ~/gh-key.json && gcloud iam service-accounts keys create ~/gh-key.json --iam-account $SA >/dev/null
echo; echo "======== COPY EVERYTHING BETWEEN THE LINES (including the { and }) ========"
cat ~/gh-key.json
echo "======== END ========"
echo "Paste it into GitHub as FIREBASE_SERVICE_ACCOUNT, then run:  rm ~/gh-key.json"
