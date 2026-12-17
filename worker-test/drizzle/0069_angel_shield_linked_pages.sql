-- Angel Shield: propagate a block to the blocked account's linked pages.
-- The original blocking actor retains control of the block.
DROP VIEW blocked_contact_pairs;
CREATE VIEW blocked_contact_pairs AS
WITH blocked_accounts AS (
  SELECT d.account_id AS blocker_id, COALESCE(p.owner_id, d.peer_id) AS blocked_owner
  FROM direct_message_options d
  LEFT JOIN account_pages p ON p.actor_id = d.peer_id
  WHERE d.blocked = 1
),
expanded AS (
  SELECT account_id AS blocker_id, peer_id AS blocked_id
  FROM direct_message_options WHERE blocked = 1
  UNION
  SELECT blocker_id, blocked_owner FROM blocked_accounts
  UNION
  SELECT b.blocker_id, p.actor_id FROM blocked_accounts b
  JOIN account_pages p ON p.owner_id = b.blocked_owner
)
SELECT blocker_id AS viewer_id, blocked_id AS peer_id FROM expanded
WHERE blocker_id <> blocked_id
UNION
SELECT blocked_id, blocker_id FROM expanded
WHERE blocker_id <> blocked_id;
