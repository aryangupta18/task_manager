const express = require("express");
const mongoose = require("mongoose");
const Task = require("../../models/Task");

const router = express.Router();

function parseTags(value) {
  if (value == null) return [];
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string") {
    return value
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeTaskPayload(body) {
  const payload = {};

  if (body.title != null) payload.title = String(body.title).trim();
  if (body.description != null) payload.description = String(body.description).trim();
  if (body.completed != null) payload.completed = Boolean(body.completed);
  if (body.priority != null) payload.priority = String(body.priority);
  if (body.dueDate !== undefined) {
    payload.dueDate = body.dueDate ? new Date(body.dueDate) : null;
  }
  if (body.tags != null) payload.tags = parseTags(body.tags);

  return payload;
}

router.get("/", async (req, res, next) => {
  try {
    const {
      q,
      status, // all | active | completed
      priority, // low|medium|high
      sort = "updatedAt",
      order = "desc",
      limit = "200",
    } = req.query;

    const filter = {};
    if (status === "active") filter.completed = false;
    if (status === "completed") filter.completed = true;
    if (priority) filter.priority = String(priority);
    if (q && String(q).trim()) filter.$text = { $search: String(q).trim() };

    const sortDir = String(order).toLowerCase() === "asc" ? 1 : -1;
    const allowedSort = new Set(["createdAt", "updatedAt", "dueDate", "priority", "title"]);
    const sortKey = allowedSort.has(String(sort)) ? String(sort) : "updatedAt";

    const lim = Math.max(1, Math.min(parseInt(String(limit), 10) || 200, 500));

    const tasks = await Task.find(filter)
      .sort({ [sortKey]: sortDir, _id: sortDir })
      .limit(lim)
      .lean();

    res.json({ ok: true, tasks });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const payload = normalizeTaskPayload(req.body);
    if (!payload.title) {
      return res.status(400).json({ ok: false, error: "Title is required" });
    }
    const task = await Task.create(payload);
    res.status(201).json({ ok: true, task });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid id" });
    }
    const task = await Task.findById(id).lean();
    if (!task) return res.status(404).json({ ok: false, error: "Not found" });
    res.json({ ok: true, task });
  } catch (err) {
    next(err);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid id" });
    }

    const payload = normalizeTaskPayload(req.body);
    if ("title" in payload && !payload.title) {
      return res.status(400).json({ ok: false, error: "Title cannot be empty" });
    }

    const task = await Task.findByIdAndUpdate(id, payload, {
      new: true,
      runValidators: true,
    }).lean();

    if (!task) return res.status(404).json({ ok: false, error: "Not found" });
    res.json({ ok: true, task });
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid id" });
    }

    const task = await Task.findByIdAndDelete(id).lean();
    if (!task) return res.status(404).json({ ok: false, error: "Not found" });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

