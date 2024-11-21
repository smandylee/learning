select
  resolution
, count(distinct(sampler_id)) as count
from file
inner join action_sample on file_id = file.id
where sampler_id >= 10
group by resolution
order by count desc
;
