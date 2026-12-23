create table products(id bigint generated always as identity primary key,title text not null,price bigint not null check(price>0),condition text default 'new',storage text,battery int,note text,stock int not null default 1,image text);
create table points(id bigint generated always as identity primary key,name text not null,address text,lat float8,lng float8);
create table orders(id bigint generated always as identity primary key,user_id bigint,product_id bigint,title text,price bigint,name text,phone text,point text,status text,created_at timestamptz default now());
alter table products enable row level security;
alter table points enable row level security;
alter table orders enable row level security;
grant all on products,points,orders to service_role;
