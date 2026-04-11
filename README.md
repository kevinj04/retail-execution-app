# Retail Execution Salesforce LWC

Minimal Salesforce DX project with one Lightning Web Component that can be added to record pages and displays `Retail Execution`.

## Structure

- `force-app/main/default/lwc/retailExecution`: LWC bundle
- `manifest/package.xml`: optional manifest-based deployment
- `docs/retailExecution-lwc.md`: developer-oriented notes for extending the LWC safely

## Deploy

Authenticate to your org first:

```bash
sf org login web --set-default-dev-hub --alias my-org
```

Then deploy either way:

```bash
sf project deploy start --source-dir force-app --target-org my-org
```

or:

```bash
sf project deploy start --manifest manifest/package.xml --target-org my-org
```

## Add To A Record Page

1. Open a record in Salesforce.
2. Go to Setup -> Object Manager -> select the object -> Lightning Record Pages, or open Lightning App Builder from an existing record page.
3. Drag the `Retail Execution` component onto the page.
4. Save and activate.
