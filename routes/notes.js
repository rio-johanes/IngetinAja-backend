const express = require("express");
const router = express.Router();

// Mock data dengan media support
let notes = [
  {
    id: 1,
    title: "Selamat datang di IngetinAja!",
    text: "Ini adalah catatan contoh dari backend dengan fitur media upload",
    checklist: [
      { text: "Setup backend", checked: true },
      { text: "Connect database", checked: false },
      { text: "Deploy aplikasi", checked: false },
    ],
    images: [],
    files: [],
    voices: [],
    reminder: null,
    collaborators: [],
    owner_name: "system",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

// Helper function untuk process reminder data
const processReminderData = (reminder) => {
  if (!reminder) return null;

  let processedReminder = null;

  try {
    if (reminder.timestamp) {
      // Jika sudah ada timestamp, validasi dan gunakan
      const date = new Date(reminder.timestamp);
      if (!isNaN(date.getTime())) {
        processedReminder = {
          timestamp: reminder.timestamp,
          date: date.toISOString().split("T")[0],
          time: date.toTimeString().split(" ")[0].substring(0, 5),
          isoString: date.toISOString(),
        };
      }
    } else if (reminder.date && reminder.time) {
      // Jika ada date dan time terpisah, buat timestamp
      const dateTimeString = `${reminder.date}T${reminder.time}`;
      const date = new Date(dateTimeString);

      if (!isNaN(date.getTime())) {
        processedReminder = {
          timestamp: date.getTime(),
          date: reminder.date,
          time: reminder.time,
          isoString: date.toISOString(),
        };
      }
    } else if (typeof reminder === "string") {
      // Jika reminder adalah string ISO
      const date = new Date(reminder);
      if (!isNaN(date.getTime())) {
        processedReminder = {
          timestamp: date.getTime(),
          date: date.toISOString().split("T")[0],
          time: date.toTimeString().split(" ")[0].substring(0, 5),
          isoString: date.toISOString(),
        };
      }
    }

    // Validasi: pastikan reminder tidak di masa lalu
    if (processedReminder && processedReminder.timestamp < Date.now()) {
      console.warn("Reminder is in the past:", processedReminder);
      return null;
    }
  } catch (error) {
    console.error("Error processing reminder:", error);
    return null;
  }

  return processedReminder;
};

// Simple authorization middleware (dalam production gunakan JWT)
const checkNoteAccess = (note, username) => {
  // Owner selalu bisa akses
  if (note.owner_name === username) return true;

  // Collaborator bisa akses
  if (note.collaborators && note.collaborators.includes(username)) return true;

  return false;
};

// GET /api/notes - Get all notes
router.get("/", (req, res) => {
  try {
    // Dalam production, ambil user dari JWT
    const currentUser = "current_user"; // Demo user

    // Filter notes yang bisa diakses user
    const accessibleNotes = notes.filter((note) =>
      checkNoteAccess(note, currentUser)
    );

    res.json({
      status: "success",
      data: accessibleNotes,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

// GET /api/notes/:id - Get note by ID
router.get("/:id", (req, res) => {
  try {
    const note = notes.find((n) => n.id === parseInt(req.params.id));
    if (!note) {
      return res.status(404).json({
        status: "error",
        message: "Note not found",
      });
    }

    // Authorization check
    const currentUser = "current_user";
    if (!checkNoteAccess(note, currentUser)) {
      return res.status(403).json({
        status: "error",
        message: "Anda tidak memiliki akses ke note ini",
      });
    }

    res.json({
      status: "success",
      data: note,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

// POST /api/notes - Create new note
router.post("/", (req, res) => {
  try {
    const {
      title,
      text,
      checklist,
      images,
      files,
      voices,
      reminder,
      collaborators,
    } = req.body;

    // Process reminder data
    const processedReminder = processReminderData(reminder);

    const newNote = {
      id: notes.length > 0 ? Math.max(...notes.map((n) => n.id)) + 1 : 1,
      title,
      text,
      checklist: checklist || [],
      images: images || [],
      files: files || [],
      voices: voices || [],
      reminder: processedReminder,
      collaborators: collaborators || [],
      owner_name: "current_user",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    notes.unshift(newNote);

    res.status(201).json({
      status: "success",
      data: newNote,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

// PUT /api/notes/:id - Update note
router.put("/:id", (req, res) => {
  try {
    const noteId = parseInt(req.params.id);
    const noteIndex = notes.findIndex((n) => n.id === noteId);

    if (noteIndex === -1) {
      return res.status(404).json({
        status: "error",
        message: "Note not found",
      });
    }

    // Authorization check
    const currentUser = "current_user";
    if (!checkNoteAccess(notes[noteIndex], currentUser)) {
      return res.status(403).json({
        status: "error",
        message: "Anda tidak memiliki akses untuk mengedit note ini",
      });
    }

    const {
      title,
      text,
      checklist,
      images,
      files,
      voices,
      reminder,
      collaborators,
    } = req.body;

    // Process reminder data
    const processedReminder = processReminderData(reminder);

    notes[noteIndex] = {
      ...notes[noteIndex],
      title,
      text,
      checklist: checklist || [],
      images: images || [],
      files: files || [],
      voices: voices || [],
      reminder: processedReminder,
      collaborators: collaborators || [],
      updated_at: new Date().toISOString(),
    };

    res.json({
      status: "success",
      data: notes[noteIndex],
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

// DELETE /api/notes/:id - Delete note
router.delete("/:id", (req, res) => {
  try {
    const noteId = parseInt(req.params.id);
    const noteIndex = notes.findIndex((n) => n.id === noteId);

    if (noteIndex === -1) {
      return res.status(404).json({
        status: "error",
        message: "Note not found",
      });
    }

    // Authorization check
    const currentUser = "current_user";
    if (!checkNoteAccess(notes[noteIndex], currentUser)) {
      return res.status(403).json({
        status: "error",
        message: "Anda tidak memiliki akses untuk menghapus note ini",
      });
    }

    const deletedNote = notes.splice(noteIndex, 1)[0];

    res.json({
      status: "success",
      data: deletedNote,
      message: "Note deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

// PATCH /api/notes/:id/share - Share note dengan collaborators
router.patch("/:id/share", (req, res) => {
  try {
    const noteId = parseInt(req.params.id);
    const noteIndex = notes.findIndex((n) => n.id === noteId);

    if (noteIndex === -1) {
      return res.status(404).json({
        status: "error",
        message: "Note not found",
      });
    }

    // Authorization check - hanya owner yang bisa share
    const currentUser = "current_user";
    if (notes[noteIndex].owner_name !== currentUser) {
      return res.status(403).json({
        status: "error",
        message: "Hanya owner yang bisa membagikan note",
      });
    }

    const { collaborators } = req.body;

    if (!Array.isArray(collaborators)) {
      return res.status(400).json({
        status: "error",
        message: "Collaborators harus berupa array",
      });
    }

    // Update collaborators
    notes[noteIndex].collaborators = collaborators;
    notes[noteIndex].updated_at = new Date().toISOString();

    res.json({
      status: "success",
      data: notes[noteIndex],
      message: "Note berhasil dibagikan",
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

// GET /api/notes/filter/reminder - Get notes dengan reminder aktif
router.get("/filter/reminder", (req, res) => {
  try {
    const currentUser = "current_user";

    const notesWithReminder = notes.filter(
      (note) =>
        checkNoteAccess(note, currentUser) &&
        note.reminder &&
        note.reminder.timestamp > Date.now()
    );

    res.json({
      status: "success",
      data: notesWithReminder,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

// PATCH /api/notes/:id/reminder - Update hanya reminder
router.patch("/:id/reminder", (req, res) => {
  try {
    const noteId = parseInt(req.params.id);
    const noteIndex = notes.findIndex((n) => n.id === noteId);

    if (noteIndex === -1) {
      return res.status(404).json({
        status: "error",
        message: "Note not found",
      });
    }

    // Authorization check
    const currentUser = "current_user";
    if (!checkNoteAccess(notes[noteIndex], currentUser)) {
      return res.status(403).json({
        status: "error",
        message: "Anda tidak memiliki akses untuk mengedit note ini",
      });
    }

    const { reminder } = req.body;
    const processedReminder = processReminderData(reminder);

    notes[noteIndex] = {
      ...notes[noteIndex],
      reminder: processedReminder,
      updated_at: new Date().toISOString(),
    };

    res.json({
      status: "success",
      data: notes[noteIndex],
      message: "Reminder berhasil diupdate",
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
});

module.exports = router;
