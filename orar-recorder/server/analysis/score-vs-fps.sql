select
  action_id
, action.name
, version
, score_max
, action_sample_score.fps
, action_sample_score.frames
from action_sample_score
inner join action_sample on action_sample.id = action_sample_id
inner join action on action.id = action_id
-- where action.name = 'Open jaw wide'
-- where action.name = 'Jaw left'
-- where action.name = 'Jaw right'
-- where action.name = 'Lip retraction'
-- where action.name = 'Lip protrusion'
order by action_sample_score.frames asc
