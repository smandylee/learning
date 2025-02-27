select
  video.width as image_width
, video.height as image_height
, bounding_box.width * video.width as box_width
, bounding_box.height * video.height as box_height
from bounding_box
inner join image on image.id = image_id
inner join video on video.id = video_id
where video.width is not null and video.height is not null
