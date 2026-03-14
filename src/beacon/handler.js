const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand, QueryCommand } = require("@aws-sdk/lib-dynamodb");

const client = new DynamoDBClient();
const ddb = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.TABLE_NAME;
const REQUIRED_PEOPLE = process.env.REQUIRED_PEOPLE.split(",").map((p) => p.trim());

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const person = body.person;

    if (!person) {
      return response(400, { error: "Missing required field: person" });
    }

    const today = new Date().toISOString().slice(0, 10);
    const timestamp = new Date().toISOString();

    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: { date: today, person, timestamp },
      })
    );

    const { Items: todayRecords } = await ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "#d = :date",
        ExpressionAttributeNames: { "#d": "date" },
        ExpressionAttributeValues: { ":date": today },
      })
    );

    const presentToday = todayRecords.map((r) => r.person);
    const missing = REQUIRED_PEOPLE.filter((p) => !presentToday.includes(p));

    return response(200, {
      today: presentToday,
      missing,
      everyone: missing.length === 0,
    });
  } catch (err) {
    console.error(err);
    return response(500, { error: "Internal server error" });
  }
};

function response(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
