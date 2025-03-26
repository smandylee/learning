select
  model
, action.name as action_name
, filename as video
, (select filename from file where id = confidence_max_file_id) as image
, no_crop_region_frames
, no_keypoint_frames
, recognized_frames
, confidence_min
, confidence_max
, confidence_avg
, confidence_median
from action_sample_confidence
inner join action_sample on action_sample.id = action_sample_id
inner join file on file.id = action_sample.file_id
inner join action on action.id = action_id
-- where model like 'jaw-box-model-%'
where model like 'tongue-box-model-%'
order by confidence_max asc
