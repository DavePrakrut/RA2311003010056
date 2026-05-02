# Notification System Design

## 1. API Design

### GET /notifications
- Fetches all notifications for a user
- Query params: `userId`, `limit`, `offset`
- Response:
  ```json
  {
    "notifications": [
      {
        "id": "notif_123",
        "userId": "user_1",
        "title": "Task Complete",
        "message": "Your task has been completed",
        "priority": 2,
        "read": false,
        "createdAt": "2026-05-02T10:30:00Z"
      }
    ],
    "total": 100
  }
  ```

### POST /notifications
- Creates a new notification
- Body:
  ```json
  {
    "userId": "user_1",
    "title": "Task Complete",
    "message": "Your task has been completed",
    "priority": 2
  }
  ```
- Response: `{ "id": "notif_123", "success": true }`

### PATCH /notifications/:id/read
- Marks notification as read
- Response: `{ "success": true }`

---

## 2. Database Schema (PostgreSQL)

### notifications table
```sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  priority INTEGER DEFAULT 1,
  read BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE notification_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID NOT NULL,
  user_id UUID NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (notification_id) REFERENCES notifications(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);
```

---

## 3. Query Optimization

### Indexing Strategy

**Index on user_id + created_at (composite)**
```sql
CREATE INDEX idx_notif_user_created ON notifications(user_id, created_at DESC);
```
- Why: Most queries filter by user_id and sort by creation time
- Benefit: O(log n) lookup + sorted results, avoids full table scan

**Index on user_id + read (composite)**
```sql
CREATE INDEX idx_notif_user_read ON notifications(user_id, read);
```
- Why: Frequently need unread notifications count per user
- Benefit: Fast unread notification queries

**Index on priority + created_at (for sorting)**
```sql
CREATE INDEX idx_notif_priority_created ON notifications(priority DESC, created_at DESC);
```
- Why: Priority filtering is important for notification display
- Benefit: Fast sorting by priority and recency

---

## 4. Performance

### Caching Strategy
- Cache unread count per user in Redis with TTL of 5 minutes
- Cache recent notifications (last 50) per user in Redis
- Invalidate cache on new notification creation
- Example: `CACHE_KEY = "user:{userId}:notifications:recent"`

### Pagination
- Always use limit and offset
- Default limit: 20, max limit: 100
- Prevents loading entire notification history into memory
- Reduces response payload size

### Example Query with Pagination
```sql
SELECT * FROM notifications
WHERE user_id = $1 AND read = false
ORDER BY priority DESC, created_at DESC
LIMIT 20 OFFSET 0;
```

---

## 5. notify_all Fix using Queue System

**Problem:** Sending notifications to millions of users synchronously causes:
- Database connection pool exhaustion
- Memory spike
- Timeout errors
- API unavailability

**Solution:** Async Queue System

1. **Producer:** API receives notify_all request, adds tasks to queue
2. **Queue:** Bull/BullMQ stores tasks in Redis
3. **Worker:** Background job processor (1-N workers) consumes tasks
4. **Processing:** Each worker processes notifications in batches
   - Batch size: 100-500 notifications per cycle
   - Processing rate: 1000+ notifications/second per worker
5. **Retry Logic:** Failed tasks retry with exponential backoff

**Architecture:**
```
POST /notifications/notify_all
  ↓
Add to Queue (instant)
  ↓
Return 202 Accepted (instant)
  ↓
Background Worker
  ↓
Insert notifications in batches
  ↓
Cache invalidation
```

**Code Example:**
```javascript
const queue = new Queue('notifications', redisConnection);

app.post('/notifications/notify_all', async (req, res) => {
  const { message, priority } = req.body;
  
  // Add job to queue
  await queue.add({ message, priority }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 }
  });
  
  res.status(202).json({ queued: true });
});

// Background worker
queue.process(10, async (job) => {
  const { message, priority } = job.data;
  const users = await getAllUsers();
  
  // Process in batches
  for (let i = 0; i < users.length; i += 500) {
    const batch = users.slice(i, i + 500);
    await insertNotificationsBatch(batch, message, priority);
  }
});
```

---

## 6. Priority Logic

### Priority Calculation Order

1. **Placement:** Highest priority factor
   - Placement result notifications appear first
   - Example: "You got selected in company X" (priority +100)

2. **Result:** Medium priority factor
   - Result announcements and updates
   - Example: "Interview result announced" (priority +50)

3. **Event:** Base priority
   - General events and announcements
   - Example: "New job posted" (priority +10)

4. **Recent First:** Tertiary sort
   - Within same priority level, newer notifications appear first
   - Sort by `created_at DESC`

### Priority Score Calculation
```
priority_score = (type_value * 100) + recency_boost
where:
  - placement = 3, result = 2, event = 1
  - recency_boost = max(0, 100 - days_old)
```

### Display Order Query
```sql
SELECT * FROM notifications
WHERE user_id = $1
ORDER BY 
  CASE 
    WHEN type = 'placement' THEN 1
    WHEN type = 'result' THEN 2
    WHEN type = 'event' THEN 3
  END ASC,
  created_at DESC
LIMIT 50;
```
