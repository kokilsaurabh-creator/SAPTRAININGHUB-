-- One-time seed: topics, materials and quizzes. After this the admin panel owns them.
-- Run once in the Neon SQL Editor after schema.sql. Re-running skips rows that already exist.

insert into topics (id,title,seq,phase,prerequisites,description,learn_days,prove_days,active) values
('0.1','Week 1 – Soft skills and Excel',0,'Onboarding','{}','Presenting, listening, business writing and Excel practice before the company email id is issued.',5,1,true),
('1.1','Organization Structure',1,'Foundation','{}','Org units of S/4HANA Cloud Public Edition and how they connect, with Indian GST context.',5,3,true),
('2.1','Product Master',2,'Master data','{1.1}','All product views: basic, UoM, plant/storage, batch, quality, purchasing, MRP, sales, accounting and costing.',7,3,true),
('2.2','Business Partner',3,'Master data','{1.1}','Customer and supplier roles; all data stored on the BP.',5,3,true),
('2.3','Purchasing Document Types and Item Categories',4,'Settings','{2.1,2.2}','PR, RFQ, PO, contract and scheduling agreement types; item categories; account assignment.',4,2,true),
('2.4','Sales Document Types, Item Categories and Copy Control',5,'Settings','{2.1,2.2}','Sales document types, item and schedule line categories, copy control matrix.',4,2,true),
('3.1','Procure to Pay (J45)',6,'Process','{2.1,2.2,2.3}','Whole J45 scope item: PR, PO, GR, supplier invoice with GST, end-to-end and FTS.',8,4,true)
on conflict (id) do nothing;

insert into materials (id,topic_id,seq,type,title,url,minutes,active) values
('0.1-M01','0.1',1,'link','Udemy – TJ Walker''s 1-Hour Public Speaking Presentation Skills Class',null,60,true),
('0.1-M02','0.1',2,'link','Udemy – Listening Skills: The Ultimate Workplace Soft Skills (key sections)',null,60,true),
('0.1-M03','0.1',3,'link','Udemy – Better Business Writing Skills',null,41,true),
('0.1-M04','0.1',4,'reading','Excel practice workbooks (VLOOKUP, pivot tables)',null,null,true),
('1.1-M01','1.1',1,'video','Org Structure video 1 – [title]',null,7,true),
('1.1-M02','1.1',2,'video','Org Structure video 2 – [title]',null,7,true),
('1.1-M03','1.1',3,'video','Org Structure video 3 – [title]',null,7,true),
('1.1-M04','1.1',4,'video','Org Structure video 4 – [title]',null,7,true),
('1.1-M05','1.1',5,'video','Org Structure video 5 – [title]',null,7,true),
('1.1-M06','1.1',6,'video','Org Structure video 6 – [title]',null,7,true),
('1.1-M07','1.1',7,'video','Org Structure video 7 – [title]',null,7,true),
('1.1-M08','1.1',8,'video','Org Structure video 8 – [title]',null,7,true),
('1.1-M09','1.1',9,'reading','Source 1 – Core understanding',null,null,true),
('1.1-M10','1.1',10,'reading','Source 2 – Assignments, impact and design',null,null,true),
('1.1-M11','1.1',11,'reading','Source 3 – Advanced and real-world complexity',null,null,true),
('1.1-M12','1.1',12,'quickref','Org Structure quick reference',null,null,true),
('2.1-M01','2.1',1,'video','1. Product master and product types',null,7,true),
('2.1-M02','2.1',2,'video','2. Basic data and HSN code',null,7,true),
('2.1-M03','2.1',3,'video','3. Units of measure',null,7,true),
('2.1-M04','2.1',4,'video','4. Plant and storage data',null,7,true),
('2.1-M05','2.1',5,'video','5. Batch management and shelf life',null,7,true),
('2.1-M06','2.1',6,'video','6. Quality view',null,7,true),
('2.1-M07','2.1',7,'video','7. Purchasing view',null,7,true),
('2.1-M08','2.1',8,'video','8. MRP type, MRP controller, lot sizing',null,7,true),
('2.1-M09','2.1',9,'video','9. Procurement type, lead times, safety stock',null,7,true),
('2.1-M10','2.1',10,'video','10. Availability check, strategy group, consumption fields',null,7,true),
('2.1-M11','2.1',11,'video','11. Sales org data: delivering plant, tax classification, item category group',null,7,true),
('2.1-M12','2.1',12,'video','12. Sales general/plant data: loading and transport group, availability',null,7,true),
('2.1-M13','2.1',13,'video','13. Valuation: valuation class, price control, prices',null,7,true),
('2.1-M14','2.1',14,'video','14. Costing view',null,7,true),
('2.1-M15','2.1',15,'video','15. End-to-end walk with one TCP product',null,7,true),
('2.1-M16','2.1',16,'reading','Doc 1 – Product type, basic data, HSN, UoM',null,null,true),
('2.1-M17','2.1',17,'reading','Doc 2 – Plant/storage, batch and shelf life, quality',null,null,true),
('2.1-M18','2.1',18,'reading','Doc 3 – Purchasing',null,null,true),
('2.1-M19','2.1',19,'reading','Doc 4 – MRP',null,null,true),
('2.1-M20','2.1',20,'reading','Doc 5 – Sales',null,null,true),
('2.1-M21','2.1',21,'reading','Doc 6 – Accounting, costing and end-to-end',null,null,true),
('2.1-M22','2.1',22,'quickref','Product Master quick reference',null,null,true)
on conflict (id) do nothing;

insert into quizzes (id,topic_id,seq,title,covers,draw_basic,draw_advanced,time_limit_min,pass_pct,active) values
('ORG-Q1','1.1',1,'Organization Quiz 1 – Source 1 Basic','Source 1',20,0,30,60,true),
('ORG-Q2','1.1',2,'Organization Quiz 2 – Source 1 Tough','Source 1',0,20,null,60,true),
('ORG-Q3','1.1',3,'Organization Quiz 3 – Source 2 Basic','Source 2',20,0,30,60,true),
('ORG-Q4','1.1',4,'Organization Quiz 4 – Source 2 Tough','Source 2',0,20,null,60,true),
('ORG-Q5','1.1',5,'Organization Quiz 5 – Source 3 Advanced','Source 3',0,20,null,60,true),
('PM-Q1','2.1',1,'Product Master Quiz 1','Doc 1',10,10,null,60,true),
('PM-Q2','2.1',2,'Product Master Quiz 2','Docs 2 + 3',10,10,null,60,true),
('PM-Q3','2.1',3,'Product Master Quiz 3','Doc 4',10,10,null,60,true),
('PM-Q4','2.1',4,'Product Master Quiz 4','Doc 5',10,10,null,60,true),
('PM-Q5','2.1',5,'Product Master Quiz 5','Doc 6 + end-to-end',10,10,null,60,true),
('BP-Q1','2.2',1,'Business Partner Quiz 1',null,10,10,null,60,false),
('BP-Q2','2.2',2,'Business Partner Quiz 2',null,10,10,null,60,false),
('BP-Q3','2.2',3,'Business Partner Quiz 3',null,10,10,null,60,false),
('PUR-Q1','2.3',1,'Purchasing Settings Quiz 1 – Basic','Docs 1–3',20,0,30,60,false),
('PUR-Q2','2.3',2,'Purchasing Settings Quiz 2 – Advanced','Docs 1–3',0,20,null,60,false),
('SD-Q1','2.4',1,'Sales Settings Quiz 1','Docs 1–3',20,0,30,60,false),
('SD-Q2','2.4',2,'Sales Settings Quiz 2','Docs 1–3',0,20,null,60,false)
on conflict (id) do nothing;

-- Topics required for programme completion
update topics set required_for_completion = true where id in ('1.1','2.1','2.2');
