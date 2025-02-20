select time_used from log
where method = 'POST' and url = '/uploads'
order by id desc
limit 5000
