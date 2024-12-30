select
  is_healthy_normal
, count(*) as count
from sampler
left join sampler_demographic on sampler_demographic.id = sampler.id
group by is_healthy_normal
