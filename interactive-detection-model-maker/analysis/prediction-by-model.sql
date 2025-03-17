select confidence, iou
from image
inner join sample_prediction
   on image_id = image.id
  and model_name = 'v1.4+100'
order by confidence asc
-- order by iou asc
