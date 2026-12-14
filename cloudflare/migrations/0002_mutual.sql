ALTER TABLE requests ADD COLUMN mutual_of TEXT REFERENCES requests(id);
CREATE TRIGGER mutual_invite AFTER INSERT ON requests
WHEN NEW.status='pending' AND EXISTS (
  SELECT 1 FROM requests WHERE sender=NEW.recipient AND recipient=NEW.sender AND status='pending'
)
BEGIN
  UPDATE requests SET mutual_of=NEW.id,status='withdrawn',updated_at=unixepoch()
    WHERE sender=NEW.recipient AND recipient=NEW.sender AND status='pending';
  UPDATE requests SET status='accepted',updated_at=unixepoch() WHERE id=NEW.id;
END;
UPDATE requests AS a SET status='withdrawn',updated_at=unixepoch(),mutual_of=(
  SELECT b.id FROM requests b WHERE b.sender=a.recipient AND b.recipient=a.sender AND b.status='pending' AND b.id>a.id
) WHERE a.status='pending' AND EXISTS (
  SELECT 1 FROM requests b WHERE b.sender=a.recipient AND b.recipient=a.sender AND b.status='pending' AND b.id>a.id
);
UPDATE requests SET status='accepted',updated_at=unixepoch()
  WHERE status='pending' AND id IN (SELECT mutual_of FROM requests WHERE mutual_of IS NOT NULL);
