const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, QueryCommand, ScanCommand } = require("@aws-sdk/lib-dynamodb");

const client = new DynamoDBClient();
const ddb = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.TABLE_NAME;
const REQUIRED_PEOPLE = process.env.REQUIRED_PEOPLE.split(",").map((p) => p.trim());

exports.handler = async (event) => {
  try {
    const params = event.queryStringParameters || {};
    const { person, month, year } = params;

    let results;

    if (person) {
      results = await queryByPerson(person, month, year);
    } else if (month) {
      results = await queryByDatePrefix(month);
    } else if (year) {
      results = await queryByDatePrefix(year);
    } else {
      results = await scanAll();
    }

    const summary = {};
    for (const r of results) {
      summary[r.person] = (summary[r.person] || 0) + 1;
    }

    const beaconsByDate = {};
    for (const r of results) {
      if (!beaconsByDate[r.date]) beaconsByDate[r.date] = new Set();
      beaconsByDate[r.date].add(r.person);
    }

    let daysEveryone = 0;
    for (const [, people] of Object.entries(beaconsByDate)) {
      if (REQUIRED_PEOPLE.every((p) => people.has(p))) {
        daysEveryone++;
      }
    }

    return response(200, {
      results,
      summary,
      total: results.length,
      days_everyone: daysEveryone,
    });
  } catch (err) {
    console.error(err);
    return response(500, { error: "Internal server error" });
  }
};

async function queryByPerson(person, month, year) {
  const params = {
    TableName: TABLE_NAME,
    IndexName: "person-date-index",
    KeyConditionExpression: "#p = :person",
    ExpressionAttributeNames: { "#p": "person" },
    ExpressionAttributeValues: { ":person": person },
  };

  const datePrefix = month || year;
  if (datePrefix) {
    params.KeyConditionExpression += " AND begins_with(#d, :prefix)";
    params.ExpressionAttributeNames["#d"] = "date";
    params.ExpressionAttributeValues[":prefix"] = datePrefix;
  }

  return paginate(QueryCommand, params);
}

async function queryByDatePrefix(prefix) {
  const params = {
    TableName: TABLE_NAME,
    FilterExpression: "begins_with(#d, :prefix)",
    ExpressionAttributeNames: { "#d": "date" },
    ExpressionAttributeValues: { ":prefix": prefix },
  };

  return paginate(ScanCommand, params);
}

async function scanAll() {
  return paginate(ScanCommand, { TableName: TABLE_NAME });
}

async function paginate(CommandClass, params) {
  const items = [];
  let lastKey;

  do {
    const result = await ddb.send(
      new CommandClass({ ...params, ExclusiveStartKey: lastKey })
    );
    items.push(...(result.Items || []));
    lastKey = result.LastEvaluatedKey;
  } while (lastKey);

  return items;
}

function response(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
