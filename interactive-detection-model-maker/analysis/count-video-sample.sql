with list as (
select
  video.id
, count(image.id) as images
from video
left join image on image.video_id = video.id
group by video.id
order by images desc
)
select
  images as sample_count,
  count(*) as video_count
from list
group by images
