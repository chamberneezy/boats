# One image for Lacus's scheduled Cloud Run jobs (deploy/README.md, "Scheduled jobs on Cloud Run"). It holds only the tools
# (Node 24, git, gcloud); every run clones the public repo at main and runs deploy/jobs/<job>.sh
# from it, so a change to a job works from the next run, with no image rebuild.
FROM node:24-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl gnupg git python3 \
 && curl -fsSL https://packages.cloud.google.com/apt/doc/apt-key.gpg | gpg --dearmor -o /usr/share/keyrings/cloud.google.gpg \
 && echo "deb [signed-by=/usr/share/keyrings/cloud.google.gpg] https://packages.cloud.google.com/apt cloud-sdk main" > /etc/apt/sources.list.d/google-cloud-sdk.list \
 && apt-get update \
 && apt-get install -y --no-install-recommends google-cloud-cli \
 && rm -rf /var/lib/apt/lists/*
COPY entry.sh /usr/local/bin/lacus-job
ENTRYPOINT ["sh", "/usr/local/bin/lacus-job"]
