select confidence
from image
inner join sample_confidence
   on image_id = image.id
  and model_name = 'v1.2-80'
order by confidence asc
