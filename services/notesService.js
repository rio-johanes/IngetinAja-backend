const pool = require("../config/db");

class NotesService {
  async getAllUserNotes(userId) {
    const query = `
      SELECT n.*, 
             array_agg(DISTINCT c.user_id) as collaborators,
             u.username as owner_name
      FROM notes n
      LEFT JOIN collaborators c ON n.id = c.note_id
      LEFT JOIN users u ON n.owner_id = u.id
      WHERE n.owner_id = $1 OR c.user_id = $1
      GROUP BY n.id, u.username
      ORDER BY n.updated_at DESC
    `;
    const result = await pool.query(query, [userId]);
    return result.rows;
  }

  async createNote(noteData) {
    const { owner_id, title, text, reminder, checklist, collaborators } =
      noteData;

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Insert note
      const noteQuery = `
        INSERT INTO notes (owner_id, title, text, reminder)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `;
      const noteResult = await client.query(noteQuery, [
        owner_id,
        title,
        text,
        reminder,
      ]);
      const note = noteResult.rows[0];

      // Insert checklist items
      if (checklist && checklist.length > 0) {
        for (const item of checklist) {
          await client.query(
            "INSERT INTO checklist_items (note_id, text, checked, position) VALUES ($1, $2, $3, $4)",
            [note.id, item.text, item.checked, item.position]
          );
        }
      }

      // Insert collaborators
      if (collaborators && collaborators.length > 0) {
        for (const collaboratorId of collaborators) {
          await client.query(
            "INSERT INTO collaborators (note_id, user_id) VALUES ($1, $2)",
            [note.id, collaboratorId]
          );
        }
      }

      await client.query("COMMIT");
      return await this.getNoteById(note.id, owner_id);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async getNoteById(noteId, userId) {
    const query = `
      SELECT n.*, 
             json_agg(
               DISTINCT jsonb_build_object(
                 'id', ci.id,
                 'text', ci.text,
                 'checked', ci.checked,
                 'position', ci.position
               )
             ) FILTER (WHERE ci.id IS NOT NULL) as checklist,
             array_agg(DISTINCT c.user_id) as collaborators,
             json_agg(
               DISTINCT jsonb_build_object(
                 'id', m.id,
                 'type', m.type,
                 'filename', m.filename,
                 'original_name', m.original_name,
                 'mime_type', m.mime_type,
                 'file_size', m.file_size,
                 'file_path', m.file_path
               )
             ) FILTER (WHERE m.id IS NOT NULL) as media,
             u.username as owner_name
      FROM notes n
      LEFT JOIN checklist_items ci ON n.id = ci.note_id
      LEFT JOIN collaborators c ON n.id = c.note_id
      LEFT JOIN media m ON n.id = m.note_id
      LEFT JOIN users u ON n.owner_id = u.id
      WHERE n.id = $1 AND (n.owner_id = $2 OR c.user_id = $2)
      GROUP BY n.id, u.username
    `;
    const result = await pool.query(query, [noteId, userId]);
    return result.rows[0];
  }
}

module.exports = new NotesService();
