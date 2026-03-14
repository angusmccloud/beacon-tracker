# Beacon Tracker

Daily check-in ("beacon") tracker for the team. Records who has checked in each day, reports who's missing, and provides historical stats.

## Prerequisites

- Node.js 20
- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)
- AWS credentials configured (`aws configure` or environment variables)

## Deploy

```bash
cd beacon
sam build
sam deploy --guided
```

During guided deploy, accept the defaults or customise as needed. SAM will create a CloudFormation stack with the DynamoDB table, Lambda functions, API Gateway, API key, and usage plan.

## Retrieve your API key

After deploy, the stack outputs include the API Key **ID**. To get the actual key value:

```bash
# Get the API Key ID from stack outputs
aws cloudformation describe-stacks \
  --stack-name <your-stack-name> \
  --query "Stacks[0].Outputs[?OutputKey=='ApiKeyId'].OutputValue" \
  --output text

# Then retrieve the key value
aws apigateway get-api-keys \
  --include-values \
  --query "items[?id=='<API_KEY_ID>'].value" \
  --output text
```

## API Usage

Replace `$API_URL` with your API Gateway endpoint and `$API_KEY` with your key value.

### POST /beacon

Record a beacon for a person. Automatically uses today's date (UTC).

```bash
curl -X POST "$API_URL/beacon" \
  -H "x-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"person": "Neil"}'
```

Response:

```json
{
  "today": ["Neil"],
  "missing": ["Chris", "Lozzi", "Josh", "Connor"],
  "everyone": false
}
```

### GET /stats

Query historical beacon data with optional filters.

**All-time stats (no params):**

```bash
curl "$API_URL/stats" -H "x-api-key: $API_KEY"
```

**Filter by year:**

```bash
curl "$API_URL/stats?year=2026" -H "x-api-key: $API_KEY"
```

**Filter by month:**

```bash
curl "$API_URL/stats?month=2026-03" -H "x-api-key: $API_KEY"
```

**Filter by person:**

```bash
curl "$API_URL/stats?person=Neil" -H "x-api-key: $API_KEY"
```

**Filter by person and year:**

```bash
curl "$API_URL/stats?person=Neil&year=2026" -H "x-api-key: $API_KEY"
```

**Filter by person and month:**

```bash
curl "$API_URL/stats?person=Neil&month=2026-03" -H "x-api-key: $API_KEY"
```

Response:

```json
{
  "results": [
    { "person": "Neil", "date": "2026-03-14", "timestamp": "2026-03-14T17:05:00Z" }
  ],
  "summary": {
    "Neil": 12,
    "Chris": 10,
    "Lozzi": 14,
    "Josh": 9,
    "Connor": 11
  },
  "total": 56,
  "days_everyone": 7
}
```

## iOS Shortcuts Setup

Create a shortcut to light your beacon with a single tap:

1. Open the **Shortcuts** app and create a new shortcut
2. Add a **Get Contents of URL** action:
   - **URL:** `https://<your-api-id>.execute-api.<region>.amazonaws.com/prod/beacon`
   - **Method:** POST
   - **Headers:**
     - `x-api-key`: your API key value
     - `Content-Type`: `application/json`
   - **Request Body (JSON):**
     ```json
     { "person": "YOUR_NAME" }
     ```
3. Add a **Get Dictionary Value** action:
   - Get the value for key `everyone` from the previous action's result
4. Add an **If** action:
   - Condition: **is equal to** `true`
   - **Then:** Show notification "Everyone has lit their beacon today!"
   - **Otherwise:** Show notification "Beacon lit! Still waiting on others."
