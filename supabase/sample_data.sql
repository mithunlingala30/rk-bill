-- OPTIONAL: demo data so you can see every screen filled in.
-- Run in the SQL Editor on a new project. Refuses to run if data already exists.
do $$
begin
  if exists (select 1 from public.intakes) or exists (select 1 from public.bills) then
    raise exception 'Tables already contain data. Sample data was not loaded.';
  end if;

  insert into public.intakes (date, material, qty, rate, supplier) values
    (current_date-20,'groundnut',3000,62,'Sri Balaji Agro'), (current_date-10,'groundnut',2500,64,'Sri Balaji Agro'),
    (current_date-19,'sesame',1000,118,'Venkat Traders'), (current_date-18,'coconut',1500,142,'Coastal Copra Co.'),
    (current_date-17,'sunflower',1200,58,'Kisan Seeds');

  insert into public.grindings (date, material, raw, oil, cake) values
    (current_date-18,'groundnut',2000,760,1150), (current_date-8,'groundnut',1500,570,860),
    (current_date-16,'sesame',800,330,440), (current_date-15,'coconut',1200,700,500), (current_date-14,'sunflower',1000,340,600);

  with b as (insert into public.bottlings (date, oil) values (current_date-16,'groundnut') returning id)
    insert into public.bottling_lines (bottling_id,size,bottles) select b.id,v.s,v.n from b, (values (1,200),(2,100),(5,40)) v(s,n);
  with b as (insert into public.bottlings (date, oil) values (current_date-6,'groundnut') returning id)
    insert into public.bottling_lines (bottling_id,size,bottles) select b.id,v.s,v.n from b, (values (0.5,100),(1,150),(5,20),(15,8)) v(s,n);
  with b as (insert into public.bottlings (date, oil) values (current_date-13,'sesame') returning id)
    insert into public.bottling_lines (bottling_id,size,bottles) select b.id,v.s,v.n from b, (values (0.5,200),(1,120),(2,20)) v(s,n);
  with b as (insert into public.bottlings (date, oil) values (current_date-12,'coconut') returning id)
    insert into public.bottling_lines (bottling_id,size,bottles) select b.id,v.s,v.n from b, (values (0.5,300),(1,250),(5,30)) v(s,n);
  with b as (insert into public.bottlings (date, oil) values (current_date-11,'sunflower') returning id)
    insert into public.bottling_lines (bottling_id,size,bottles) select b.id,v.s,v.n from b, (values (1,150),(5,20),(15,4)) v(s,n);

  -- bills (totals worked out by hand: subtotal, discount, total)
  with b as (insert into public.bills (bill_date,customer_name,customer_phone,subtotal,discount,total,method,status) values (now()-interval '12 days','Ravi Traders','9876500011',27150,0,27150,'Cash','paid') returning id)
    insert into public.bill_items (bill_id,line_no,kind,oil,size,name,unit,qty,rate) select b.id,v.* from b, (values (1,'bottle','groundnut',1::numeric,'Groundnut oil 1 L','bottle',40,310),(2,'bottle','groundnut',5,'Groundnut oil 5 L','bottle',10,1475)) v;
  with b as (insert into public.bills (bill_date,customer_name,customer_phone,subtotal,discount,total,method,status) values (now()-interval '9 days','Lakshmi Stores','9876500022',46650,0,46650,'UPI','paid') returning id)
    insert into public.bill_items (bill_id,line_no,kind,oil,size,name,unit,qty,rate) select b.id,v.* from b, (values (1,'bottle','sesame',0.5,'Sesame oil 500 ml','bottle',50,285),(2,'bottle','sesame',1,'Sesame oil 1 L','bottle',30,560),(3,'bottle','coconut',0.5,'Coconut oil 500 ml','bottle',80,195)) v;
  with b as (insert into public.bills (bill_date,customer_name,customer_phone,subtotal,discount,total,method,status) values (now()-interval '5 days','Sri Murugan Mess','9876500033',59130,0,59130,'Credit','pending') returning id)
    insert into public.bill_items (bill_id,line_no,kind,oil,size,name,unit,qty,rate) select b.id,v.* from b, (values (1,'bottle','groundnut',15::numeric,'Groundnut oil 15 L','bottle',4,4420),(2,'bottle','groundnut',2,'Groundnut oil 2 L','bottle',20,620),(3,'bottle','coconut',5,'Coconut oil 5 L','bottle',10,1805),(4,'cake','groundnut',null,'Groundnut cake','kg',200,55)) v;
  with b as (insert into public.bills (bill_date,customer_name,customer_phone,subtotal,discount,total,method,status) values (now()-interval '1 day','Walk-in customer','',30000,0,30000,'Cash','paid') returning id)
    insert into public.bill_items (bill_id,line_no,kind,oil,size,name,unit,qty,rate) select b.id,v.* from b, (values (1,'bottle','sunflower',1::numeric,'Sunflower oil 1 L','bottle',40,180),(2,'bottle','coconut',1,'Coconut oil 1 L','bottle',60,380)) v;
  with b as (insert into public.bills (bill_date,customer_name,customer_phone,subtotal,discount,total,method,status) values (now(),'Ravi Traders','9876500011',9300,100,9200,'UPI','paid') returning id)
    insert into public.bill_items (bill_id,line_no,kind,oil,size,name,unit,qty,rate) select b.id,v.* from b, (values (1,'bottle','groundnut',1::numeric,'Groundnut oil 1 L','bottle',30,310)) v;
end $$;
