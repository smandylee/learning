select
  group_type
, count(image.id) as count
from keypoint
inner join bounding_box on bounding_box.id = bounding_box_id
inner join image on image.id = image_id
inner join video on video.id = video_id
inner join person on person.id = person_id
group by person.group_type
