require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const uri = process.env.MONGO_URI;
const client = new MongoClient(uri);
const dbName = 'whatsapp';
const collectionName = 'processed_messages';

function getDirection(from) {
  return from.startsWith('91') ? 'inbound' : 'outbound';
}

async function processFile(filePath) {
  const rawData = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(rawData);
  const db = client.db(dbName);
  const collection = db.collection(collectionName);

  const entry = data?.metaData?.entry?.[0];
  const value = entry?.changes?.[0]?.value;

  if (value?.messages) {
    const messages = value.messages;
    for (const msg of messages) {
      const direction = getDirection(msg.from);
      const contact = value.contacts?.[0];
      const doc = {
        message_id: msg.id,
        wa_id: contact?.wa_id,
        name: contact?.profile?.name,
        from: msg.from,
        to: value.metadata.display_phone_number,
        text: msg.text?.body || '',
        type: msg.type,
        direction,
        timestamp: parseInt(msg.timestamp),
        status: 'sent' // default status
      };
      await collection.updateOne(
        { message_id: doc.message_id },
        { $set: doc },
        { upsert: true }
      );
      console.log(`Inserted/Updated message: ${doc.message_id}`);
    }
  }

  if (value?.statuses) {
    const statuses = value.statuses;
    for (const status of statuses) {
      await collection.updateOne(
        { message_id: status.id || status.meta_msg_id },
        {
          $set: {
            status: status.status,
            status_updated_at: parseInt(status.timestamp)
          }
        }
      );
      console.log(`Updated status for: ${status.id}`);
    }
  }
}

async function run() {
  try {
    await client.connect();
    console.log('Connected to MongoDB');

    const dataDir = path.join(__dirname, 'data');
    const files = fs.readdirSync(dataDir);

    for (const file of files) {
      const fullPath = path.join(dataDir, file);
      console.log(`Processing: ${file}`);
      await processFile(fullPath);
    }

    console.log('All files processed');
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.close();
    console.log('MongoDB connection closed');
  }
}

run();
