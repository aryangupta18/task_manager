const mongoose = require("mongoose");

const PRIORITIES = ["low", "medium", "high"];

const TaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    completed: { type: Boolean, default: false },
    priority: { type: String, enum: PRIORITIES, default: "medium" },
    dueDate: { type: Date, default: null },
    tags: { type: [String], default: [] },
  },
  { timestamps: true }
);

TaskSchema.index({ title: "text", description: "text", tags: "text" });

module.exports = mongoose.model("Task", TaskSchema);

