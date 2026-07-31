const mongoose = require("mongoose");

const entrySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  date: {
    type: Date,
    required: true,
  },
  mood: {
    type: String,
    required: true,
  },
  note: {
    type: String,
  },
});

module.exports = mongoose.model("Entry", entrySchema);
