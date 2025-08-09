const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

// Define schema to match your parser.js output
const messageSchema = new mongoose.Schema({
  message_id: String,
  wa_id: String,
  name: String,
  from: String,
  to: String,
  text: String,
  type: String,
  direction: String,
  timestamp: Number,
  status: String,
  status_updated_at: Number
}, { collection: 'processed_messages' }); // Force correct collection

const Message = mongoose.model('Message', messageSchema);

// ✅ GET all conversations (latest message per wa_id)
router.get('/conversations', async (req, res) => {
  try {
    const messages = await Message.aggregate([
      { $sort: { timestamp: -1 } },
      {
        $group: {
          _id: "$wa_id",
          wa_id: { $first: "$wa_id" },
          name: { $first: "$name" },
          latestMessage: { $first: "$text" },
          lastTimestamp: { $first: "$timestamp" },
          status: { $first: "$status" }
        }
      },
      { $sort: { lastTimestamp: -1 } }
    ]);
    res.json(messages);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ✅ GET all messages for a conversation
router.get('/messages/:wa_id', async (req, res) => {
  try {
    const messages = await Message.find({ wa_id: req.params.wa_id }).sort({ timestamp: 1 });
    res.json(messages);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ✅ POST a new message (for Task 3 - Send Message demo)
router.post('/messages', async (req, res) => {
  try {
    const { wa_id, name, text } = req.body;
    const newMessage = new Message({
      message_id: `local-${Date.now()}`,
      wa_id,
      name,
      from: "me",
      to: wa_id,
      text,
      type: "text",
      direction: "outbound",
      timestamp: Math.floor(Date.now() / 1000),
      status: "sent"
    });
    await newMessage.save();
    res.status(201).json(newMessage);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
