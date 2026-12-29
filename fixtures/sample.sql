INSERT INTO staff VALUES
('sample','preview@example.test','Local Preview','Admin'),
('nina','nina@example.test','Nina Roy','Manager'),
('arjun','arjun@example.test','Arjun Rao','Contributor'),
('diya','diya@example.test','Diya Shah','Contributor');

-- All names and activity below are fictional. Dates follow the workspace time zone.
INSERT INTO clients(id,name,industry,brief,owner,contact) VALUES
('oak','Oak & Linen','Home decor','Introduce a collection of handwoven textiles through short films.','nina','Meera'),
('drift','Drift Coffee','Food and beverage','Launch a new coffee subscription page.','nina','Kabir'),
('cove','Cove Studio','Fashion','Plan the next collection launch and editorial shoots.','sample','Riya'),
('moss','Moss Garden','Lifestyle','Explore a monthly video series on indoor gardening.','sample','Anya');
INSERT INTO client_memberships VALUES ('oak','arjun'),('drift','diya'),('cove','diya'),('oak','diya');

INSERT INTO deals VALUES
('films','oak','Collection films','Won','Reel','Film and edit three product reels.',3,6000000,'Half on kickoff, half on delivery',date('now','+330 minutes','+10 days')),
('site','drift','Subscription page','Won','Website','Design and build the subscription page.',1,7500000,'Two installments',date('now','+330 minutes','+14 days')),
('social','cove','Monthly content','Won','Retainer','Create four editorial posts per month.',4,4500000,'Monthly',date('now','+330 minutes','+9 days')),
('garden','moss','Plant care series','Proposal','Reel','Three short guides for new plant owners.',3,3900000,'Half in advance',date('now','+330 minutes','+21 days'));
INSERT INTO services SELECT 'service-'||id,id,title,quantity FROM deals;
INSERT INTO engagements(id,client,deal,title,kind,scope,quantity,value,due)
SELECT id,client,id,title,kind,scope,quantity,value,due FROM deals WHERE stage='Won';
UPDATE engagements SET renewal=date('now','+330 minutes','+12 days') WHERE id='social';
INSERT INTO milestones(id,engagement,title,due) SELECT 'm-'||id,id,'Client review',date(due,'-2 days') FROM engagements;
INSERT INTO deliverables(id,engagement,milestone,period,slot,title,criteria,due) VALUES
('weave','films','m-films','',1,'Loom to living room','Show the weaving process and finished throw.',date('now','+330 minutes','+2 days')),
('linen','films','m-films','',2,'Linen edit','Use natural light and add captions.',date('now','+330 minutes','+5 days')),
('coffee','site','m-site','',1,'Subscription landing page','Show both plans on mobile and desktop.',date('now','+330 minutes','+6 days')),
('lookbook','social','m-social',strftime('%Y-%m','now','+330 minutes'),1,'Studio lookbook','Include the collection launch date.',date('now','+330 minutes','+4 days'));
INSERT INTO tasks(id,deliverable,title,owner,due,depends,done) VALUES
('cut','weave','Edit the first cut','arjun',date('now','+330 minutes','-2 days'),NULL,1),
('review','weave','Review the first cut','sample',date('now','+330 minutes'), 'cut',0),
('layout','coffee','Finish mobile layouts','diya',date('now','+330 minutes'),NULL,0),
('copy','lookbook','Approve launch captions','nina',date('now','+330 minutes','+1 day'),NULL,0),
('shots','linen','Select product shots','arjun',date('now','+330 minutes','+1 day'),NULL,0),
('plans','coffee','Add subscription pricing','diya',date('now','+330 minutes','+2 days'),NULL,0),
('final','linen','Edit the linen reel','arjun',date('now','+330 minutes','+3 days'),'shots',0),
('publish','lookbook','Review the post schedule','sample',date('now','+330 minutes','+3 days'),'copy',0);
INSERT INTO requests(id,client,task,title,contact,owner,due) VALUES
('prices','drift','plans','Confirm the new plan prices','Kabir','nina',date('now','+330 minutes')),
('images','oak','shots','Share final product photos','Meera','nina',date('now','+330 minutes','+1 day'));
INSERT INTO installments SELECT 'deposit-'||id,id,'First installment',value/2,date('now','+330 minutes','-2 days') FROM engagements;
INSERT INTO installments SELECT 'balance-'||id,id,'Balance',value/2,due FROM engagements;
INSERT INTO receipts(id,installment,amount,date,reference) SELECT 'receipt-'||id,id,amount,due,'Sample payment' FROM installments WHERE id IN ('deposit-films','deposit-site');
INSERT INTO notes(id,client,kind,title,body,pinned) VALUES
('tone','oak','Brand','Art direction','Use soft daylight and keep the focus on the texture of the fabric.',1),
('audience','drift','Brief','Audience','Start with home brewers who want to try a different roast each month.',1);
INSERT INTO activity(client,actor,detail,created) VALUES
('moss','Local Preview','Sent the plant care proposal.',datetime('now','+330 minutes','-2 days')),
('cove','Diya Shah','Shared the lookbook layout.',datetime('now','+330 minutes','-1 day')),
('drift','Nina Roy','Requested updated subscription prices.',datetime('now','+330 minutes','-4 hours')),
('oak','Arjun Rao','Finished the first cut for Oak & Linen.',datetime('now','+330 minutes','-2 hours')),
('cove','Nina Roy','Added captions for the collection launch.',datetime('now','+330 minutes','-25 minutes'));
