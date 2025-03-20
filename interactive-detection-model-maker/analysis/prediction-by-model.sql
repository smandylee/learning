select confidence, iou
from image
inner join sample_prediction
   on image_id = image.id
  and model_name = 'v1.2-80'
inner join video on video.id = video_id
inner join person on person.id = person_id
where iou is not null
-- where group_type = 'test'
order by confidence asc
-- order by iou asc
