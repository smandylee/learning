select
  video.width as image_width
, video.height as image_height
, avg(bounding_box.width * video.width) as box_width
, avg(bounding_box.height * video.height) as box_height
, count(*) count
from bounding_box
inner join image on image.id = image_id
inner join video on video.id = video_id
where video.width is not null and video.height is not null
group by image_width, image_height
