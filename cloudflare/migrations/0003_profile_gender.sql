ALTER TABLE profiles ADD COLUMN gender TEXT NOT NULL DEFAULT ''
  CHECK(gender IN ('','女性','男性','非二元','其他','不公開'));
