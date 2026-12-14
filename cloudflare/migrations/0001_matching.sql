CREATE TABLE members (
  id TEXT PRIMARY KEY NOT NULL,
  google_sub TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE
    CHECK (email LIKE '%@gm.ntpu.edu.tw' AND instr(email,'@') = length(email)-14 AND length(email)>15)
);
CREATE TABLE profiles (
  id TEXT PRIMARY KEY NOT NULL REFERENCES members(id),
  nickname TEXT NOT NULL CHECK(length(trim(nickname)) BETWEEN 1 AND 24),
  department TEXT NOT NULL CHECK(length(trim(department)) BETWEEN 1 AND 40),
  intro TEXT NOT NULL CHECK(length(trim(intro)) BETWEEN 1 AND 180),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  edit_count INTEGER NOT NULL DEFAULT 0 CHECK(edit_count IN (0,1)),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX public_cards ON profiles(active,id);
CREATE TABLE contacts (
  id TEXT PRIMARY KEY NOT NULL REFERENCES profiles(id),
  type TEXT NOT NULL CHECK(type IN ('Instagram','LINE','Email')),
  value TEXT NOT NULL CHECK(length(trim(value)) BETWEEN 1 AND 100)
);
CREATE TABLE requests (
  id TEXT PRIMARY KEY NOT NULL,
  sender TEXT NOT NULL REFERENCES profiles(id),
  recipient TEXT NOT NULL REFERENCES profiles(id),
  message TEXT NOT NULL DEFAULT '' CHECK(length(message)<=100),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','accepted','withdrawn','rejected','unmatched')),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  CHECK(sender<>recipient)
);
CREATE UNIQUE INDEX one_pending ON requests(sender) WHERE status='pending';
CREATE INDEX inbox ON requests(recipient,status);
CREATE INDEX outbox ON requests(sender,status);
CREATE TABLE pairings (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES profiles(id),
  partner_id TEXT NOT NULL UNIQUE REFERENCES profiles(id),
  request_id TEXT NOT NULL REFERENCES requests(id),
  CHECK(user_id<>partner_id)
);
CREATE TRIGGER available_only BEFORE INSERT ON requests
WHEN NEW.status<>'pending' OR EXISTS (
  SELECT 1 FROM pairings WHERE user_id IN (NEW.sender,NEW.recipient)
) OR (SELECT count(*) FROM profiles WHERE id IN (NEW.sender,NEW.recipient) AND active=1)<>2
BEGIN
  SELECT RAISE(ABORT,'unavailable');
END;
CREATE TRIGGER request_transition BEFORE UPDATE ON requests
WHEN OLD.sender<>NEW.sender OR OLD.recipient<>NEW.recipient OR OLD.id<>NEW.id
  OR NOT ((OLD.status='pending' AND NEW.status IN ('accepted','rejected','withdrawn'))
       OR (OLD.status='accepted' AND NEW.status='unmatched'))
BEGIN
  SELECT RAISE(ABORT,'invalid transition');
END;
CREATE TRIGGER accept_pair AFTER UPDATE OF status ON requests WHEN NEW.status='accepted'
BEGIN
  INSERT INTO pairings(user_id,partner_id,request_id)
    VALUES(NEW.sender,NEW.recipient,NEW.id),(NEW.recipient,NEW.sender,NEW.id);
  UPDATE requests SET status='rejected',updated_at=unixepoch()
    WHERE status='pending' AND recipient IN (NEW.sender,NEW.recipient);
  UPDATE requests SET status='withdrawn',updated_at=unixepoch()
    WHERE status='pending' AND sender IN (NEW.sender,NEW.recipient);
END;
CREATE TRIGGER release_pair AFTER UPDATE OF status ON requests WHEN NEW.status='unmatched'
BEGIN
  DELETE FROM pairings WHERE request_id=NEW.id;
END;
CREATE VIEW available_profiles AS
  SELECT id,nickname,department,intro FROM profiles
  WHERE active=1 AND NOT EXISTS (SELECT 1 FROM pairings WHERE user_id=profiles.id);
