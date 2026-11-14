-- Recommended centres across India (run after seed.sql). Safe to re-run.
-- approximate (city-level) coordinates for distance sorting; directions search by name
update public.clinics set lat=19.0047, lng=72.8434 where name='Tata Memorial Hospital';
update public.clinics set lat=18.5276, lng=73.8714 where name='Sassoon General Hospital';
update public.clinics set lat=18.9400, lng=72.8350 where name like 'Government Dental College%';
update public.clinics set lat=18.4580, lng=73.8580 where name like 'Bharati Vidyapeeth%';
insert into public.clinics (name, kind, city, address, lat, lng)
select v.name, v.kind, v.city, v.address, v.lat, v.lng from (values
 ('ACTREC (Tata Memorial Centre)', 'cancer_centre', 'Navi Mumbai', 'Kharghar', 19.0330, 73.0670),
 ('All India Institute of Medical Sciences (AIIMS)', 'government', 'New Delhi', 'Ansari Nagar', 28.5672, 77.2100),
 ('Cancer Institute (WIA)', 'cancer_centre', 'Chennai', 'Adyar', 13.0063, 80.2574),
 ('Kidwai Memorial Institute of Oncology', 'cancer_centre', 'Bengaluru', 'Dr M H Marigowda Road', 12.9380, 77.5960),
 ('Regional Cancer Centre', 'cancer_centre', 'Thiruvananthapuram', 'Medical College Campus', 8.5240, 76.9280),
 ('MNJ Institute of Oncology & Regional Cancer Centre', 'cancer_centre', 'Hyderabad', 'Red Hills', 17.3990, 78.4690),
 ('Chittaranjan National Cancer Institute', 'cancer_centre', 'Kolkata', 'Hazra Road', 22.5260, 88.3460),
 ('Tata Medical Center', 'cancer_centre', 'Kolkata', 'New Town, Rajarhat', 22.5780, 88.4830),
 ('Gujarat Cancer & Research Institute', 'cancer_centre', 'Ahmedabad', 'Civil Hospital Campus, Asarwa', 23.0530, 72.6030),
 ('Homi Bhabha Cancer Hospital', 'cancer_centre', 'Varanasi', 'Lahartara', 25.2820, 82.9990),
 ('PGIMER', 'government', 'Chandigarh', 'Sector 12', 30.7650, 76.7750),
 ('Dr. B. Borooah Cancer Institute', 'cancer_centre', 'Guwahati', 'Gopinath Nagar', 26.1470, 91.7600),
 ('Sawai Man Singh (SMS) Hospital', 'government', 'Jaipur', 'JLN Marg', 26.9050, 75.8150),
 ('Government Medical College & Hospital', 'government', 'Nagpur', 'Medical Square', 21.1310, 79.0920),
 ('Government Dental College & Hospital', 'dental', 'Ahmedabad', 'Civil Hospital Campus, Asarwa', 23.0530, 72.6030),
 ('Maulana Azad Institute of Dental Sciences', 'dental', 'New Delhi', 'MAMC Complex, Bahadur Shah Zafar Marg', 28.6380, 77.2410)
) as v(name, kind, city, address, lat, lng)
where not exists (select 1 from public.clinics c where c.name = v.name and c.city = v.city);
