select
  model_name
, min(confidence) as min_confidence
, avg(confidence) as avg_confidence
, max(confidence) as max_confidence
, count(confidence) as count_confidence
, min(iou) as min_iou
, avg(iou) as avg_iou
, max(iou) as max_iou
, count(iou) as count_iou
from image
inner join sample_prediction
   on image_id = image.id
group by model_name
