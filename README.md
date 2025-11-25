# Docker Cloud Build

```yaml
- name: Build & deploy
  uses: ./.github/actions/deploy-cloud-run
  env:
    APPLICATION: "JARB"
    ENVIRONMENT: "staging"
    SLACK_BOT_TOKEN: ${{ secrets.SLACK_TOKEN }}
    SLACK_DEPLOYMENTS_CHANNEL: ${{ secrets.SLACK_DEPLOYMENTS_CHANNEL }}
  with:
    gcp-project-id: staging-just-about-b6587c00
    gcp-service-account-key: ${{ secrets.GCP_SERVICE_ACCOUNT_KEY }}
    gcp-cloud-build-machine-type: E2_HIGHCPU_32
    gcp-cloud-storage-bucket: just-about-cloud-build
    gcp-artifact-registry-repository: jarb
    gcp-cloud-run-service-name: jarb
    gcp-cloud-run-port: 2337
    gcp-cloud-run-scaling-min-max: "0,1"
    gcp-secrets-manager-secret-env-key: DOPPLER_TOKEN
    gcp-secrets-manager-secret-id: doppler-jarb-staging
    image-sources: "apps/jarb,yarn.lock,package.json,packages,Dockerfile.jarb"
    image-path: ./Dockerfile.jarb
    image-name: jarb # jarb:feat-foobar
    image-tag-format: $BRANCH
    image-tag-latest: true
```
