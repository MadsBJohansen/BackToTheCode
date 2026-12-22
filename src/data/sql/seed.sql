-- Ansvarlige: MJ, AA, RG, GC
USE projekt3_gruppe_4_db;

INSERT INTO zip_code(zip_code, city)
VALUES  ('2200', 'København N'),
        ('2600', 'Glostrup'),
        ('2605', 'Brøndby'),
        ('2300', 'København S'),
        ('5000', 'Odense C'),
        ('8000', 'Aarhus C'),
        ('9000', 'Aalborg');

-- Password = 'demo' (BCrypt, virker med Spring Securitys BCryptPasswordEncoder)
SET @demo = '$2a$10$Y/lmprXp2F9azH1kYbZ5sOB/nXUS2b6vTAgZX8QIjD1UXkPlcrCRK';

INSERT INTO user (first_name, last_name, username, password_hash, role)
VALUES
    ('Demo',   'Demosen',  'demo',   @demo, 'ADMIN'),               -- id 1
    ('Mads',   'Johansen', 'mads',   @demo, 'ADMIN'),               -- id 2
    ('Gustav', 'Clement',  'gustav', @demo, 'BUSINESS_DEVELOPER'),  -- id 3
    ('Al',     'Agami',    'al',     @demo, 'DATA_REGISTRATION'),   -- id 4
    ('Rasmus', 'Gøtze',    'rasmus', @demo, 'DAMAGE_AND_REPAIR');  -- id 5

INSERT INTO customer (first_name, last_name, email, phone_number, street_address, zip_code_id)
VALUES  ('Bjørn', 'Programmering',   'bjoern@example.com', '+4511223344', 'Guldbergsgade 29', 1),   -- id 1
        ('Oskar', 'It&Forret',       'oskar@example.com',  '+4522334455', 'Guldbergsgade 29', 1),   -- id 2
        ('Jaron', 'Systemudvikling', 'jaron@example.com',  '+4533445566', 'Guldbergsgade 29', 1),   -- id 3
        ('Sofie', 'Hansen',          'sofie@example.com',  '+4544556677', 'Vesterbrogade 12', 4),   -- id 4
        ('Emil',  'Nielsen',         'emil@example.com',   '+4555667788', 'Kongensgade 8',    5),   -- id 5
        ('Laura', 'Pedersen',        'laura@example.com',  '+4566778899', 'Strøget 40',       6);   -- id 6

INSERT INTO location (name, street_address, zip_code_id)
VALUES  ('Bilabonnement A/S', 'Vibeholmsvej', 3);

-- 10 biler: 4 i en igangværende lejeperiode, 3 med en kontrakt, der ikke er startet, og 3 ledige.
INSERT INTO car (vin, trim_level, mileage, base_price, co2_emission,
                 license_plate, current_location_id, brand, model, year)
VALUES
    ('HBUSRJGF9CBFPR9BN', 'allure',     61860, 140000.00, 105.0, 'AB12345', 1, 'Fiat',       '500 Vita comfort 70 HK',             2023),  -- id 1  AVAILABLE
    ('2T1BURHE7JC019482', 'rivoli',     27160, 330000.00,   0.0, 'CD67890', 1, 'Polestar',   '2 Plus Standard Range Single Motor', 2022),  -- id 2  RENTED (startet)
    ('WVWZZZE1ZMP012345', 'Life',       48500, 290000.00,   0.0, 'EF23456', 1, 'Volkswagen', 'ID.3 Pro 58 kWh',                    2021),  -- id 3  AVAILABLE
    ('VF3UPHNSKPL123456', 'Allure',     22400, 210000.00,  98.0, 'GH34567', 1, 'Peugeot',    '208 1.2 PureTech 100 HK',            2023),  -- id 4  RENTED (startet)
    ('JTDKB3FU803456789', 'Active',     35900, 195000.00,  92.0, 'IJ45678', 1, 'Toyota',     'Yaris 1.5 Hybrid 116 HK',            2022),  -- id 5  RENTED (startet)
    ('KNAB3512AP1234567', 'Prestige',   15200, 155000.00, 108.0, 'KL56789', 1, 'Kia',        'Picanto 1.0 MPI 67 HK',              2023),  -- id 6  RENTED (startet)
    ('TMBJC7NY8P1234567', 'Sportline',  41000, 420000.00,   0.0, 'MN67890', 1, 'Skoda',      'Enyaq 80 Sportline',                 2023),  -- id 7  RENTED (ikke startet)
    ('5YJ3E7EB4PF123456', 'Long Range',  9800, 450000.00,   0.0, 'OP78901', 1, 'Tesla',      'Model 3 Long Range AWD',             2024),  -- id 8  RENTED (ikke startet)
    ('VF1AG000X64123456', 'Techno',     12300, 260000.00,   0.0, 'QR89012', 1, 'Renault',    'Zoe R135 52 kWh',                    2023),  -- id 9  RENTED (ikke startet)
    ('VF7SXHMZ6KT123456', 'Feel',       98700, 150000.00, 112.0, 'ST90123', 1, 'Citroën',    'C3 1.2 PureTech 83 HK',              2019);  -- id 10 AVAILABLE

-- Ingen afsluttede kontrakter: ingen er returneret eller annulleret.
-- Startet = kan kun returneres. Ikke startet = kan kun annulleres.
-- Månedspris = ContractService.calculateMonthlyPrice x rabat (3 mdr. 0 %, 6 mdr. 5 %, 12 mdr. 10 %).
INSERT INTO contract (customer_id, car_id, location_id, user_id, start_date, car_return_date, return_mileage, canceled_at, period, monthly_price)
VALUES
    -- Startet
    (1, 2, 1, 4, '2026-11-24', NULL, NULL, NULL, 6,  3396.25),  -- id 1, bil 2, slut 2027-05-24
    (2, 4, 1, 4, '2026-10-01', NULL, NULL, NULL, 3,  2275.00),  -- id 2, bil 4, slut 2027-01-01
    (3, 5, 1, 4, '2026-09-15', NULL, NULL, NULL, 12, 1901.25),  -- id 3, bil 5, slut 2027-09-15
    (4, 6, 1, 2, '2026-11-01', NULL, NULL, NULL, 6,  1595.21),  -- id 4, bil 6, slut 2027-05-01
    -- Ikke startet
    (5, 7, 1, 4, '2027-03-01', NULL, NULL, NULL, 6,  4322.50),  -- id 5, bil 7
    (6, 8, 1, 4, '2027-04-01', NULL, NULL, NULL, 3,  4875.00),  -- id 6, bil 8
    (1, 9, 1, 4, '2027-05-01', NULL, NULL, NULL, 12, 2535.00);  -- id 7, bil 9

-- Seneste række pr. bil (changed_at) er bilens nuværende status.
-- Bilen oprettes som AVAILABLE, og createContract sætter den til RENTED.
INSERT INTO car_status_log (car_id, changed_at, status)
VALUES  (1,  '2026-08-01 09:00:00', 'AVAILABLE'),
        (2,  '2026-08-01 09:00:00', 'AVAILABLE'),
        (2,  '2026-11-20 10:00:00', 'RENTED'),
        (3,  '2026-08-01 09:00:00', 'AVAILABLE'),
        (4,  '2026-08-01 09:00:00', 'AVAILABLE'),
        (4,  '2026-09-25 10:00:00', 'RENTED'),
        (5,  '2026-08-01 09:00:00', 'AVAILABLE'),
        (5,  '2026-09-10 10:00:00', 'RENTED'),
        (6,  '2026-08-01 09:00:00', 'AVAILABLE'),
        (6,  '2026-10-28 10:00:00', 'RENTED'),
        (7,  '2026-08-01 09:00:00', 'AVAILABLE'),
        (7,  '2026-11-30 10:00:00', 'RENTED'),
        (8,  '2026-08-01 09:00:00', 'AVAILABLE'),
        (8,  '2026-12-01 10:00:00', 'RENTED'),
        (9,  '2026-08-01 09:00:00', 'AVAILABLE'),
        (10, '2026-08-01 09:00:00', 'AVAILABLE');

-- Ingen skaderapporter: de opstår, når I selv registrerer en returnering.

-- ============================================================
-- EKSTRA TESTDATA (kun tilføjet, intet ændret ovenfor)
-- ============================================================
INSERT INTO zip_code(zip_code, city)
VALUES  ('2100', 'København Ø'),
        ('2400', 'København NV'),
        ('2500', 'Valby'),
        ('2700', 'Brønshøj'),
        ('2800', 'Kongens Lyngby'),
        ('2900', 'Hellerup'),
        ('2630', 'Taastrup'),
        ('2750', 'Ballerup'),
        ('3000', 'Helsingør'),
        ('4000', 'Roskilde'),
        ('4700', 'Næstved'),
        ('6000', 'Kolding'),
        ('7100', 'Vejle'),
        ('8200', 'Aarhus N'),
        ('9200', 'Aalborg SV');  -- id 8-22

INSERT INTO location (name, street_address, zip_code_id)
VALUES  ('DS Salon København', 'Sundkrogsgade 21', 8),
        ('DS Salon Aarhus', 'Hasselager Allé 5', 21),
        ('DS Salon Odense', 'Middelfartvej 455', 5),
        ('FDM Testcenter Glostrup', 'Hvissingevej 116', 2),
        ('FDM Testcenter Aarhus', 'Edwin Rahrs Vej 54', 21),
        ('FDM Testcenter Odense', 'Petersmindevej 1', 5),
        ('FDM Testcenter Aalborg', 'Hjulmagervej 25', 22);  -- id 2-8 (2-4 DS Salon, 5-8 FDM)

INSERT INTO customer (first_name, last_name, email, phone_number, street_address, zip_code_id)
VALUES
    ('Mathias', 'Andersen', 'mathias.andersen@example.com', '+4560000959', 'Østerbrogade 112', 8),  -- id 7
    ('Ida', 'Christensen', 'ida.christensen@example.com', '+4560001096', 'Nørrebrogade 45', 1),  -- id 8
    ('Frederik', 'Larsen', 'frederik.larsen@example.com', '+4560001233', 'Amagerbrogade 88', 4),  -- id 9
    ('Clara', 'Sørensen', 'clara.soerensen@example.com', '+4560001370', 'Frederikssundsvej 30', 9),  -- id 10
    ('Lucas', 'Rasmussen', 'lucas.rasmussen@example.com', '+4560001507', 'Valby Langgade 61', 10),  -- id 11
    ('Anna', 'Jørgensen', 'anna.joergensen@example.com', '+4560001644', 'Frederikssundsvej 210', 11),  -- id 12
    ('Noah', 'Petersen', 'noah.petersen@example.com', '+4560001781', 'Lyngby Hovedgade 14', 12),  -- id 13
    ('Emma', 'Madsen', 'emma.madsen@example.com', '+4560001918', 'Strandvejen 155', 13),  -- id 14
    ('William', 'Kristensen', 'william.kristensen@example.com', '+4560002055', 'Hovedvejen 98', 2),  -- id 15
    ('Freja', 'Olsen', 'freja.olsen@example.com', '+4560002192', 'Park Allé 7', 3),  -- id 16
    ('Oliver', 'Thomsen', 'oliver.thomsen@example.com', '+4560002329', 'Taastrup Hovedgade 50', 14),  -- id 17
    ('Alma', 'Christiansen', 'alma.christiansen@example.com', '+4560002466', 'Ballerup Byvej 22', 15),  -- id 18
    ('Victor', 'Poulsen', 'victor.poulsen@example.com', '+4560002603', 'Stengade 33', 16),  -- id 19
    ('Ella', 'Johansen', 'ella.johansen@example.com', '+4560002740', 'Algade 19', 17),  -- id 20
    ('Magnus', 'Møller', 'magnus.moeller@example.com', '+4560002877', 'Axeltorv 4', 18),  -- id 21
    ('Karla', 'Mortensen', 'karla.mortensen@example.com', '+4560003014', 'Vestergade 70', 5),  -- id 22
    ('Elias', 'Jensen', 'elias.jensen@example.com', '+4560003151', 'Kongensgade 52', 5),  -- id 23
    ('Agnes', 'Knudsen', 'agnes.knudsen@example.com', '+4560003288', 'Jernbanegade 11', 19),  -- id 24
    ('Carl', 'Hansen', 'carl.hansen@example.com', '+4560003425', 'Søndergade 26', 20),  -- id 25
    ('Sofia', 'Nielsen', 'sofia.nielsen@example.com', '+4560003562', 'Søndergade 3', 6),  -- id 26
    ('Alfred', 'Pedersen', 'alfred.pedersen@example.com', '+4560003699', 'Frederiks Allé 90', 6),  -- id 27
    ('Olivia', 'Mikkelsen', 'olivia.mikkelsen@example.com', '+4560003836', 'Randersvej 140', 21),  -- id 28
    ('Oscar', 'Jakobsen', 'oscar.jakobsen@example.com', '+4560003973', 'Boulevarden 13', 7),  -- id 29
    ('Josefine', 'Lund', 'josefine.lund@example.com', '+4560004110', 'Hobrovej 300', 22),  -- id 30
    ('Malthe', 'Holm', 'malthe.holm@example.com', '+4560004247', 'Classensgade 18', 8),  -- id 31
    ('Asta', 'Schmidt', 'asta.schmidt@example.com', '+4560004384', 'Jagtvej 120', 1),  -- id 32
    ('Felix', 'Frederiksen', 'felix.frederiksen@example.com', '+4560004521', 'Holmbladsgade 9', 4),  -- id 33
    ('Luna', 'Eriksen', 'luna.eriksen@example.com', '+4560004658', 'Tagensvej 170', 9),  -- id 34
    ('August', 'Kjær', 'august.kjaer@example.com', '+4560004795', 'Toftegårds Allé 3', 10),  -- id 35
    ('Lærke', 'Andreasen', 'laerke.andreasen@example.com', '+4560004932', 'Kongevejen 77', 12),  -- id 36
    ('Anton', 'Berg', 'anton.berg@example.com', '+4560005069', 'Hellerupvej 40', 13),  -- id 37
    ('Nora', 'Vestergaard', 'nora.vestergaard@example.com', '+4560005206', 'Hersegade 12', 17),  -- id 38
    ('Valdemar', 'Bach', 'valdemar.bach@example.com', '+4560005343', 'Overgade 23', 5),  -- id 39
    ('Isabella', 'Dahl', 'isabella.dahl@example.com', '+4560005480', 'Haderslevvej 61', 19),  -- id 40
    ('Johan', 'Bang', 'johan.bang@example.com', '+4560005617', 'Vestergade 8', 20),  -- id 41
    ('Mille', 'Nygaard', 'mille.nygaard@example.com', '+4560005754', 'Jægergårdsgade 66', 6),  -- id 42
    ('Storm', 'Winther', 'storm.winther@example.com', '+4560005891', 'Trøjborgvej 25', 21),  -- id 43
    ('Liva', 'Krogh', 'liva.krogh@example.com', '+4560006028', 'Vesterbro 51', 7),  -- id 44
    ('Arthur', 'Juhl', 'arthur.juhl@example.com', '+4560006165', 'Søndre Ringvej 15', 2),  -- id 45
    ('Vigga', 'Lauridsen', 'vigga.lauridsen@example.com', '+4560006302', 'Køgevej 101', 14),  -- id 46
    ('Konrad', 'Svendsen', 'konrad.svendsen@example.com', '+4560006439', 'Linde Allé 6', 15),  -- id 47
    ('Merle', 'Kristiansen', 'merle.kristiansen@example.com', '+4560006576', 'Kongevejen 55', 16),  -- id 48
    ('Theo', 'Lindberg', 'theo.lindberg@example.com', '+4560006713', 'Ringstedgade 48', 18),  -- id 49
    ('Esther', 'Bruun', 'esther.bruun@example.com', '+4560006850', 'Strandboulevarden 99', 8);  -- id 50

-- 30 ekstra biler (id 11-40). DS-biler står hos DS Salon (lokation 2-4).
INSERT INTO car (vin, trim_level, mileage, base_price, co2_emission,
                 license_plate, current_location_id, brand, model, year)
VALUES
    ('VR1JJEHZ9PY100001', 'Performance Line', 18400, 310000.00, 0.0, 'UV11223', 2, 'DS', 'DS 3 E-Tense 156 HK', 2023),  -- id 11
    ('VR1J4HNSKPY100002', 'Rivoli', 24100, 380000.00, 26.0, 'UV22334', 2, 'DS', 'DS 4 E-Tense 225 HK', 2023),  -- id 12
    ('VR1J45GBUNY100003', 'Opera', 31500, 520000.00, 30.0, 'UV33445', 3, 'DS', 'DS 7 E-Tense 4x4 300 HK', 2022),  -- id 13
    ('VR1JJEHZ9RY100004', 'Opera', 6200, 340000.00, 0.0, 'UV44556', 4, 'DS', 'DS 3 E-Tense 156 HK', 2024),  -- id 14
    ('VR1J4HNSKRY100005', 'Pallas', 8800, 360000.00, 110.0, 'UV55667', 3, 'DS', 'DS 4 1.2 PureTech 130 HK', 2024),  -- id 15
    ('VR1J45GBURY100006', 'Etoile', 11900, 560000.00, 28.0, 'UV66778', 4, 'DS', 'DS 7 E-Tense 4x4 360 HK', 2024),  -- id 16
    ('WVWZZZAWZPU100007', 'Life', 28700, 185000.00, 109.0, 'XA12121', 1, 'Volkswagen', 'Polo 1.0 TSI 95 HK', 2023),  -- id 17
    ('WVGZZZE2ZPP100008', 'Pro', 19300, 380000.00, 0.0, 'XA23232', 1, 'Volkswagen', 'ID.4 Pro 77 kWh', 2023),  -- id 18
    ('YV1XZK9V3P1100009', 'Plus', 22800, 395000.00, 0.0, 'XA34343', 1, 'Volvo', 'EX30 Single Motor ER', 2024),  -- id 19
    ('YV1XZ14V1N2100010', 'Core', 45200, 340000.00, 32.0, 'XA45454', 1, 'Volvo', 'XC40 T4 Recharge', 2022),  -- id 20
    ('JTDKBABB3PA100011', 'Style', 16500, 230000.00, 99.0, 'XA56565', 1, 'Toyota', 'Corolla 1.8 Hybrid 140 HK', 2023),  -- id 21
    ('JTDABAAH4PA100012', 'Active', 12700, 255000.00, 0.0, 'XA67676', 1, 'Toyota', 'bZ4X FWD 71 kWh', 2024),  -- id 22
    ('KNACC81GFP5100013', 'Upgrade', 27400, 330000.00, 0.0, 'XA78787', 1, 'Kia', 'Niro EV 64 kWh', 2023),  -- id 23
    ('KNADB81BXR6100014', 'GT-Line', 9100, 410000.00, 0.0, 'XA89898', 1, 'Kia', 'EV6 RWD 77 kWh', 2024),  -- id 24
    ('KMHKR81EFPU100015', 'Advanced', 21000, 300000.00, 0.0, 'XB10101', 1, 'Hyundai', 'Kona Electric 65 kWh', 2023),  -- id 25
    ('KMHKM81CXNU100016', 'Essential', 52300, 210000.00, 102.0, 'XB21212', 1, 'Hyundai', 'i20 1.0 T-GDi 100 HK', 2022),  -- id 26
    ('UU1DJF00X71100017', 'Expression', 33600, 165000.00, 118.0, 'XB32323', 1, 'Dacia', 'Sandero Stepway TCe 90', 2023),  -- id 27
    ('VR3UHZKXZPT100018', 'Allure', 14400, 285000.00, 0.0, 'XB43434', 1, 'Peugeot', 'e-2008 54 kWh', 2023),  -- id 28
    ('VR7ACYHZKPL100019', 'Shine', 26900, 240000.00, 0.0, 'XB54545', 1, 'Citroën', 'ë-C4 50 kWh', 2022),  -- id 29
    ('W0V7H9EJ4P4100020', 'GS', 17800, 260000.00, 0.0, 'XB65656', 1, 'Opel', 'Corsa Electric 51 kWh', 2023),  -- id 30
    ('TMBJB9NE1P0100021', 'Style', 38200, 270000.00, 125.0, 'XB76767', 1, 'Skoda', 'Octavia Combi 1.5 TSI 150 HK', 2023),  -- id 31
    ('VSSZZZKJZPR100022', 'Xcellence', 29500, 235000.00, 113.0, 'XB87878', 1, 'Seat', 'Arona 1.0 TSI 110 HK', 2023),  -- id 32
    ('WMW11DJ0XP2100023', 'Classic', 13900, 290000.00, 0.0, 'XB98989', 1, 'Mini', 'Cooper SE 54 kWh', 2024),  -- id 33
    ('WBA11FF0XP5100024', 'M Sport', 24600, 480000.00, 0.0, 'XC10202', 1, 'BMW', 'i4 eDrive40', 2023),  -- id 34
    ('LRWYGCEK1PC100025', 'RWD', 31200, 340000.00, 0.0, 'XC20303', 1, 'Tesla', 'Model Y RWD', 2023),  -- id 35
    ('LPSVSEDEXPL100026', 'Long Range', 10500, 430000.00, 0.0, 'XC30404', 1, 'Polestar', '2 Long Range Dual Motor', 2024),  -- id 36
    ('ZFA3120000P100027', 'La Prima', 7400, 250000.00, 0.0, 'XC40505', 1, 'Fiat', '500e 42 kWh', 2024),  -- id 37
    ('JMZDJ2W70P0100028', 'Exclusive-Line', 41800, 285000.00, 128.0, 'XC50606', 1, 'Mazda', 'CX-30 2.0 e-Skyactiv G', 2022),  -- id 38
    ('SJNFAAJ11U2100029', 'N-Connecta', 36500, 315000.00, 0.0, 'XC60707', 1, 'Nissan', 'Leaf e+ 62 kWh', 2022),  -- id 39
    ('VF1RJA00X70100030', 'Techno', 15600, 275000.00, 0.0, 'XC70808', 1, 'Renault', 'Megane E-Tech EV60', 2023);  -- id 40

-- Ekstra kontrakter (id 8-26). Kørende og kommende kontrakter.
INSERT INTO contract (customer_id, car_id, location_id, user_id, start_date, car_return_date, return_mileage, canceled_at, period, monthly_price)
VALUES
    (7, 11, 2, 4, '2026-10-15', NULL, NULL, NULL, 6, 3190.42),  -- id 8, bil 11, slut 2027-04-15
    (8, 13, 3, 4, '2026-07-01', NULL, NULL, NULL, 6, 5351.67),  -- id 9, bil 13, slut 2027-01-01
    (9, 17, 1, 4, '2026-11-01', NULL, NULL, NULL, 3, 2004.17),  -- id 10, bil 17, slut 2027-02-01
    (10, 18, 1, 4, '2026-03-01', NULL, NULL, NULL, 12, 3705.00),  -- id 11, bil 18, slut 2027-03-01
    (12, 20, 1, 2, '2026-09-20', NULL, NULL, NULL, 3, 3683.33),  -- id 12, bil 20, slut 2026-12-20
    (12, 22, 1, 4, '2026-12-01', NULL, NULL, NULL, 6, 2624.38),  -- id 13, bil 22, slut 2027-06-01
    (14, 24, 1, 4, '2026-08-15', NULL, NULL, NULL, 6, 4219.58),  -- id 14, bil 24, slut 2027-02-15
    (15, 25, 1, 4, '2026-05-01', NULL, NULL, NULL, 12, 2925.00),  -- id 15, bil 25, slut 2027-05-01
    (2, 27, 1, 4, '2026-11-15', NULL, NULL, NULL, 3, 1787.50),  -- id 16, bil 27, slut 2027-02-15
    (18, 30, 1, 1, '2026-10-01', NULL, NULL, NULL, 6, 2675.83),  -- id 17, bil 30, slut 2027-04-01
    (20, 31, 1, 4, '2026-01-15', NULL, NULL, NULL, 12, 2632.50),  -- id 18, bil 31, slut 2027-01-15
    (24, 34, 1, 4, '2026-09-01', NULL, NULL, NULL, 12, 4680.00),  -- id 19, bil 34, slut 2027-09-01
    (26, 36, 1, 4, '2026-11-20', NULL, NULL, NULL, 3, 4658.33),  -- id 20, bil 36, slut 2027-02-20
    (7, 14, 4, 4, '2027-02-01', NULL, NULL, NULL, 12, 3315.00),  -- id 21, bil 14, ikke startet
    (12, 21, 1, 4, '2027-01-15', NULL, NULL, NULL, 3, 2491.67),  -- id 22, bil 21, ikke startet
    (16, 26, 1, 4, '2027-01-01', NULL, NULL, NULL, 6, 2161.25),  -- id 23, bil 26, ikke startet
    (8, 28, 1, 2, '2027-02-15', NULL, NULL, NULL, 6, 2933.13),  -- id 24, bil 28, ikke startet
    (29, 35, 1, 4, '2027-03-01', NULL, NULL, NULL, 12, 3315.00),  -- id 25, bil 35, ikke startet
    (4, 38, 1, 4, '2027-01-10', NULL, NULL, NULL, 3, 3087.50);  -- id 26, bil 38, ikke startet

-- Status for de nye biler. Ledige: 12, 15, 16, 19, 23, 29, 32, 33, 37, 39, 40
INSERT INTO car_status_log (car_id, changed_at, status)
VALUES  (11, '2026-08-01 12:53:42', 'AVAILABLE'),
        (11, '2026-10-10 09:44:46', 'RENTED'),
        (12, '2026-08-01 14:11:15', 'AVAILABLE'),
        (13, '2026-06-12 07:52:44', 'AVAILABLE'),
        (13, '2026-06-26 08:19:07', 'RENTED'),
        (14, '2026-08-01 16:45:19', 'AVAILABLE'),
        (14, '2026-12-06 08:42:48', 'RENTED'),
        (15, '2026-08-01 13:39:25', 'AVAILABLE'),
        (16, '2026-08-01 17:36:33', 'AVAILABLE'),
        (17, '2026-08-01 08:03:21', 'AVAILABLE'),
        (17, '2026-10-27 16:14:15', 'RENTED'),
        (18, '2026-02-10 10:54:30', 'AVAILABLE'),
        (18, '2026-02-24 07:40:57', 'RENTED'),
        (19, '2026-08-01 08:33:52', 'AVAILABLE'),
        (20, '2026-08-01 14:53:39', 'AVAILABLE'),
        (20, '2026-09-15 14:36:45', 'RENTED'),
        (21, '2026-08-01 08:16:18', 'AVAILABLE'),
        (21, '2026-12-05 11:22:52', 'RENTED'),
        (22, '2026-08-01 08:39:04', 'AVAILABLE'),
        (22, '2026-11-26 17:01:53', 'RENTED'),
        (23, '2026-08-01 14:43:41', 'AVAILABLE'),
        (24, '2026-08-01 08:04:33', 'AVAILABLE'),
        (24, '2026-08-10 17:17:37', 'RENTED'),
        (25, '2026-04-12 09:15:13', 'AVAILABLE'),
        (25, '2026-04-26 11:03:50', 'RENTED'),
        (26, '2026-08-01 17:36:47', 'AVAILABLE'),
        (26, '2026-12-04 08:07:34', 'RENTED'),
        (27, '2026-08-01 17:30:21', 'AVAILABLE'),
        (27, '2026-11-10 17:39:34', 'RENTED'),
        (28, '2026-08-01 14:13:16', 'AVAILABLE'),
        (28, '2026-12-03 07:54:09', 'RENTED'),
        (29, '2026-08-01 11:01:28', 'AVAILABLE'),
        (30, '2026-08-01 07:50:52', 'AVAILABLE'),
        (30, '2026-09-26 17:08:01', 'RENTED'),
        (31, '2025-12-27 09:25:27', 'AVAILABLE'),
        (31, '2026-01-10 12:16:19', 'RENTED'),
        (32, '2026-08-01 14:37:48', 'AVAILABLE'),
        (33, '2026-08-01 09:37:33', 'AVAILABLE'),
        (34, '2026-08-01 16:50:34', 'AVAILABLE'),
        (34, '2026-08-27 09:08:39', 'RENTED'),
        (35, '2026-08-01 17:23:35', 'AVAILABLE'),
        (35, '2026-12-02 12:36:56', 'RENTED'),
        (36, '2026-08-01 17:11:57', 'AVAILABLE'),
        (36, '2026-11-15 10:17:24', 'RENTED'),
        (37, '2026-08-01 08:52:33', 'AVAILABLE'),
        (38, '2026-08-01 17:35:15', 'AVAILABLE'),
        (38, '2026-12-01 17:23:54', 'RENTED'),
        (39, '2026-08-01 10:25:12', 'AVAILABLE'),
        (40, '2026-08-01 13:46:45', 'AVAILABLE');

-- ============================================================
-- HISTORIK: 20 biler mere, afsluttede kontrakter og skaderapporter
-- ============================================================
-- 20 ekstra biler (id 41-60). Bil 41-42 står hos FDM efter returnering.
INSERT INTO car (vin, trim_level, mileage, base_price, co2_emission,
                 license_plate, current_location_id, brand, model, year)
VALUES
    ('VR1JJEHZ9PY100031', 'Rivoli', 29800, 320000.00, 0.0, 'UV77889', 5, 'DS', 'DS 3 E-Tense 156 HK', 2023),  -- id 41
    ('VR1J4HNSKPY100032', 'Performance Line', 35100, 375000.00, 26.0, 'UV88990', 6, 'DS', 'DS 4 E-Tense 225 HK', 2022),  -- id 42
    ('VR1J45GBUPY100033', 'Rivoli', 27600, 540000.00, 29.0, 'UV99001', 2, 'DS', 'DS 7 E-Tense 4x4 300 HK', 2023),  -- id 43
    ('VR1JJEHZ9RY100034', 'Pallas', 12400, 330000.00, 0.0, 'UV10112', 3, 'DS', 'DS 3 E-Tense 156 HK', 2024),  -- id 44
    ('WVWZZZE1ZRP100035', 'Pro', 18900, 300000.00, 0.0, 'XD11223', 1, 'Volkswagen', 'ID.3 Pro S 77 kWh', 2024),  -- id 45
    ('WVWZZZCDZPW100036', 'Life', 44700, 265000.00, 118.0, 'XD22334', 1, 'Volkswagen', 'Golf 1.5 eTSI 150 HK', 2022),  -- id 46
    ('YV1XZK9V3R1100037', 'Ultra', 15300, 430000.00, 0.0, 'XD33445', 1, 'Volvo', 'EX30 Twin Motor Performance', 2024),  -- id 47
    ('JTDKBABB3PA100038', 'Active', 38800, 205000.00, 96.0, 'XD44556', 1, 'Toyota', 'Yaris Cross 1.5 Hybrid', 2022),  -- id 48
    ('KNACC81GFR5100039', 'Advance', 21600, 345000.00, 0.0, 'XD55667', 1, 'Kia', 'EV3 81 kWh', 2024),  -- id 49
    ('KMHKR81EFRU100040', 'Ioniq Line', 26300, 420000.00, 0.0, 'XD66778', 1, 'Hyundai', 'Ioniq 5 RWD 77 kWh', 2023),  -- id 50
    ('VR3UHZKXZRT100041', 'GT', 17200, 295000.00, 0.0, 'XD77889', 1, 'Peugeot', 'e-208 51 kWh', 2024),  -- id 51
    ('W0V7H9EJ4R4100042', 'GS', 23900, 280000.00, 0.0, 'XD88990', 1, 'Opel', 'Mokka Electric 54 kWh', 2023),  -- id 52
    ('TMBJC7NY8R1100043', 'Loden', 31400, 460000.00, 0.0, 'XD99001', 1, 'Skoda', 'Enyaq 85 Loden', 2023),  -- id 53
    ('LRW3E7EB4PC100044', 'Standard', 52800, 330000.00, 0.0, 'XE10112', 1, 'Tesla', 'Model 3 RWD', 2022),  -- id 54
    ('WMW11DJ0XR2100045', 'Favoured', 9600, 310000.00, 0.0, 'XE21223', 1, 'Mini', 'Aceman SE 54 kWh', 2024),  -- id 55
    ('VF1RJA00X72100046', 'Iconic', 28100, 255000.00, 0.0, 'XE32334', 1, 'Renault', '5 E-Tech 52 kWh', 2024),  -- id 56
    ('ZFA3120000R100047', 'Icon', 41200, 175000.00, 112.0, 'XE43445', 1, 'Fiat', 'Panda 1.0 Hybrid 70 HK', 2022),  -- id 57
    ('JMZDJ2W70R0100048', 'Homura', 19700, 320000.00, 121.0, 'XE54556', 1, 'Mazda', 'CX-5 2.5 e-Skyactiv G', 2023),  -- id 58
    ('UU1DJF00X72100049', 'Journey', 36900, 195000.00, 108.0, 'XE65667', 1, 'Dacia', 'Jogger TCe 110', 2022),  -- id 59
    ('SJNFAAJ11R2100050', 'Acenta', 14800, 340000.00, 0.0, 'XE76778', 1, 'Nissan', 'Ariya 63 kWh', 2024);  -- id 60

-- 124 kontrakter mere (id 27-150), sorteret efter startdato: returnerede, annullerede, kørende og kommende.
-- Kunde 43-50 har ingen kontrakter.
INSERT INTO contract (customer_id, car_id, location_id, user_id, start_date, car_return_date, return_mileage, canceled_at, period, monthly_price)
VALUES
    (25, 54, 1, 4, '2024-02-11', '2024-05-08', 17418, NULL, 3, 3575.00),  -- id 27, bil 54, returneret
    (17, 7, 1, 4, '2024-02-15', '2024-08-13', 15426, NULL, 6, 4322.50),  -- id 28, bil 7, returneret
    (32, 10, 1, 4, '2024-02-21', NULL, NULL, '2024-02-20', 3, 1625.00),  -- id 29, bil 10, annulleret
    (1, 10, 1, 4, '2024-03-02', '2025-03-04', 53872, NULL, 12, 1462.50),  -- id 30, bil 10, returneret
    (16, 20, 1, 4, '2024-03-03', NULL, NULL, '2024-02-23', 3, 3683.33),  -- id 31, bil 20, annulleret
    (16, 20, 1, 4, '2024-03-05', '2025-03-03', 24633, NULL, 12, 3315.00),  -- id 32, bil 20, returneret + skaderapport
    (38, 26, 1, 4, '2024-03-06', '2025-03-06', 28633, NULL, 12, 2047.50),  -- id 33, bil 26, returneret + skaderapport
    (1, 25, 1, 4, '2024-03-10', '2024-06-09', 7108, NULL, 3, 3250.00),  -- id 34, bil 25, returneret + skaderapport
    (38, 37, 1, 2, '2024-03-20', '2025-03-22', 4093, NULL, 12, 2437.50),  -- id 35, bil 37, returneret
    (25, 9, 1, 2, '2024-04-02', '2025-04-04', 7032, NULL, 12, 2535.00),  -- id 36, bil 9, returneret + skaderapport
    (20, 38, 1, 1, '2024-04-04', '2024-10-02', 17473, NULL, 6, 2933.13),  -- id 37, bil 38, returneret
    (36, 1, 1, 2, '2024-04-05', '2024-07-05', 21259, NULL, 3, 1516.67),  -- id 38, bil 1, returneret
    (11, 59, 1, 4, '2024-04-06', '2024-07-05', 13067, NULL, 3, 2112.50),  -- id 39, bil 59, returneret
    (1, 53, 1, 1, '2024-05-02', '2024-11-03', 15159, NULL, 6, 4734.17),  -- id 40, bil 53, returneret
    (22, 41, 2, 4, '2024-05-04', '2024-11-06', 13882, NULL, 6, 3293.33),  -- id 41, bil 41, returneret
    (5, 32, 1, 1, '2024-05-21', '2024-08-21', 11296, NULL, 3, 2545.83),  -- id 42, bil 32, returneret
    (19, 60, 1, 1, '2024-06-05', '2024-09-04', 5680, NULL, 3, 3683.33),  -- id 43, bil 60, returneret + skaderapport
    (36, 54, 1, 2, '2024-06-08', '2024-09-08', 24819, NULL, 3, 3575.00),  -- id 44, bil 54, returneret
    (19, 31, 1, 2, '2024-06-10', '2024-12-11', 21420, NULL, 6, 2778.75),  -- id 45, bil 31, returneret
    (39, 24, 1, 4, '2024-06-17', '2025-06-16', 5699, NULL, 12, 3997.50),  -- id 46, bil 24, returneret
    (42, 49, 1, 4, '2024-06-18', '2024-12-17', 9798, NULL, 6, 3550.63),  -- id 47, bil 49, returneret + skaderapport
    (16, 52, 1, 4, '2024-06-18', '2024-09-18', 9122, NULL, 3, 3033.33),  -- id 48, bil 52, returneret + skaderapport
    (27, 8, 1, 4, '2024-06-22', '2024-12-21', 4661, NULL, 6, 4631.25),  -- id 49, bil 8, returneret + skaderapport
    (27, 13, 3, 4, '2024-06-29', '2024-09-29', 13474, NULL, 3, 5633.33),  -- id 50, bil 13, returneret
    (24, 25, 1, 2, '2024-07-08', '2025-01-08', 11351, NULL, 6, 3087.50),  -- id 51, bil 25, returneret
    (8, 1, 1, 4, '2024-08-06', NULL, NULL, '2024-07-30', 3, 1516.67),  -- id 52, bil 1, annulleret
    (32, 40, 1, 4, '2024-08-06', '2025-02-08', 8202, NULL, 6, 2830.21),  -- id 53, bil 40, returneret
    (24, 1, 1, 1, '2024-08-12', '2025-08-09', 41928, NULL, 12, 1365.00),  -- id 54, bil 1, returneret
    (11, 45, 1, 4, '2024-08-14', '2024-11-12', 8250, NULL, 3, 3250.00),  -- id 55, bil 45, returneret + skaderapport
    (7, 3, 1, 4, '2024-08-24', '2024-11-22', 22339, NULL, 3, 3141.67),  -- id 56, bil 3, returneret
    (6, 35, 1, 4, '2024-08-26', '2025-02-28', 16925, NULL, 6, 3499.17),  -- id 57, bil 35, returneret
    (13, 57, 1, 2, '2024-09-01', '2024-12-03', 19167, NULL, 3, 1895.83),  -- id 58, bil 57, returneret
    (35, 7, 1, 2, '2024-09-10', '2025-03-11', 22618, NULL, 6, 4322.50),  -- id 59, bil 7, returneret + skaderapport
    (37, 32, 1, 4, '2024-09-13', '2024-12-11', 14056, NULL, 3, 2545.83),  -- id 60, bil 32, returneret + skaderapport
    (5, 12, 2, 2, '2024-10-01', '2025-01-01', 11906, NULL, 3, 4116.67),  -- id 61, bil 12, returneret + skaderapport
    (27, 2, 1, 1, '2024-10-06', '2025-04-07', 15595, NULL, 6, 3396.25),  -- id 62, bil 2, returneret + skaderapport
    (32, 28, 1, 4, '2024-10-06', '2025-04-08', 8280, NULL, 6, 2933.13),  -- id 63, bil 28, returneret
    (11, 42, 2, 4, '2024-10-06', NULL, NULL, '2024-10-05', 6, 3859.38),  -- id 64, bil 42, annulleret
    (19, 54, 1, 4, '2024-10-08', '2025-04-06', 37454, NULL, 6, 3396.25),  -- id 65, bil 54, returneret + skaderapport
    (7, 52, 1, 2, '2024-10-17', '2025-04-14', 12778, NULL, 6, 2881.67),  -- id 66, bil 52, returneret
    (5, 42, 2, 1, '2024-10-20', '2025-10-18', 27424, NULL, 12, 3656.25),  -- id 67, bil 42, returneret
    (3, 6, 1, 4, '2024-10-21', '2025-01-20', 7750, NULL, 3, 1679.17),  -- id 68, bil 6, returneret
    (4, 13, 3, 4, '2024-11-01', '2025-02-01', 16950, NULL, 3, 5633.33),  -- id 69, bil 13, returneret + skaderapport
    (8, 38, 1, 4, '2024-11-04', '2025-02-04', 21837, NULL, 3, 3087.50),  -- id 70, bil 38, returneret + skaderapport
    (36, 27, 1, 4, '2024-11-17', '2025-05-16', 20388, NULL, 6, 1698.13),  -- id 71, bil 27, returneret
    (33, 51, 1, 4, '2024-11-17', '2025-11-15', 11926, NULL, 12, 2876.25),  -- id 72, bil 51, returneret
    (15, 39, 1, 2, '2024-11-30', '2025-05-27', 22483, NULL, 6, 3241.88),  -- id 73, bil 39, returneret + skaderapport
    (35, 41, 2, 4, '2024-12-02', NULL, NULL, '2024-11-29', 6, 3293.33),  -- id 74, bil 41, annulleret
    (8, 53, 1, 4, '2024-12-03', '2025-11-30', 27039, NULL, 12, 4485.00),  -- id 75, bil 53, returneret
    (13, 30, 1, 4, '2024-12-05', '2025-12-02', 13774, NULL, 12, 2535.00),  -- id 76, bil 30, returneret
    (36, 29, 1, 1, '2024-12-11', '2025-03-11', 14839, NULL, 3, 2600.00),  -- id 77, bil 29, returneret
    (15, 3, 1, 4, '2024-12-20', '2025-12-20', 38261, NULL, 12, 2827.50),  -- id 78, bil 3, returneret
    (40, 56, 1, 1, '2024-12-28', '2025-06-28', 18375, NULL, 6, 2624.38),  -- id 79, bil 56, returneret + skaderapport
    (42, 57, 1, 4, '2025-01-01', '2025-04-03', 23261, NULL, 3, 1895.83),  -- id 80, bil 57, returneret + skaderapport
    (18, 5, 1, 4, '2025-01-02', NULL, NULL, '2024-12-25', 3, 2112.50),  -- id 81, bil 5, annulleret
    (7, 31, 1, 4, '2025-01-09', NULL, NULL, '2025-01-08', 3, 2925.00),  -- id 82, bil 31, annulleret
    (11, 49, 1, 4, '2025-01-11', NULL, NULL, '2025-01-09', 6, 3550.63),  -- id 83, bil 49, annulleret
    (35, 5, 1, 4, '2025-01-12', '2025-04-14', 20824, NULL, 3, 2112.50),  -- id 84, bil 5, returneret + skaderapport
    (22, 19, 1, 4, '2025-01-14', '2025-04-13', 13037, NULL, 3, 4279.17),  -- id 85, bil 19, returneret
    (31, 31, 1, 4, '2025-01-26', '2025-07-26', 30871, NULL, 6, 2778.75),  -- id 86, bil 31, returneret
    (22, 12, 2, 4, '2025-01-28', '2026-01-27', 19777, NULL, 12, 3705.00),  -- id 87, bil 12, returneret
    (10, 48, 1, 2, '2025-02-17', '2025-08-14', 24842, NULL, 6, 2109.79),  -- id 88, bil 48, returneret
    (26, 17, 1, 2, '2025-03-05', '2025-09-07', 20147, NULL, 6, 1903.96),  -- id 89, bil 17, returneret
    (18, 38, 1, 1, '2025-03-07', '2025-09-07', 29344, NULL, 6, 2933.13),  -- id 90, bil 38, returneret + skaderapport
    (5, 35, 1, 4, '2025-03-26', '2025-06-27', 20026, NULL, 3, 3683.33),  -- id 91, bil 35, returneret + skaderapport
    (34, 10, 1, 4, '2025-04-02', '2025-09-30', 71185, NULL, 6, 1543.75),  -- id 92, bil 10, returneret + skaderapport
    (36, 44, 3, 4, '2025-04-04', '2026-04-06', 10867, NULL, 12, 3217.50),  -- id 93, bil 44, returneret
    (37, 20, 1, 4, '2025-04-06', '2025-10-03', 32712, NULL, 6, 3499.17),  -- id 94, bil 20, returneret + skaderapport
    (5, 7, 1, 2, '2025-04-07', '2026-04-07', 36043, NULL, 12, 4095.00),  -- id 95, bil 7, returneret + skaderapport
    (6, 26, 1, 4, '2025-04-08', '2025-07-06', 33963, NULL, 3, 2275.00),  -- id 96, bil 26, returneret + skaderapport
    (21, 50, 1, 4, '2025-04-08', '2025-07-09', 16882, NULL, 3, 4550.00),  -- id 97, bil 50, returneret
    (36, 29, 1, 4, '2025-04-10', '2025-10-12', 19670, NULL, 6, 2470.00),  -- id 98, bil 29, returneret + skaderapport
    (35, 16, 4, 1, '2025-04-25', '2025-10-27', 8799, NULL, 6, 5763.33),  -- id 99, bil 16, returneret + skaderapport
    (28, 34, 1, 4, '2025-04-29', '2025-10-30', 18358, NULL, 6, 4940.00),  -- id 100, bil 34, returneret
    (12, 2, 1, 4, '2025-05-02', '2025-07-31', 18204, NULL, 3, 3575.00),  -- id 101, bil 2, returneret + skaderapport
    (8, 57, 1, 4, '2025-05-06', '2026-05-06', 36726, NULL, 12, 1706.25),  -- id 102, bil 57, returneret
    (17, 19, 1, 4, '2025-05-15', '2025-11-15', 17228, NULL, 6, 4065.21),  -- id 103, bil 19, returneret
    (29, 47, 1, 1, '2025-06-04', '2025-12-01', 11500, NULL, 6, 4425.42),  -- id 104, bil 47, returneret
    (16, 27, 1, 2, '2025-06-16', '2025-09-13', 23756, NULL, 3, 1787.50),  -- id 105, bil 27, returneret + skaderapport
    (18, 39, 1, 1, '2025-07-01', '2025-12-29', 29068, NULL, 6, 3241.88),  -- id 106, bil 39, returneret + skaderapport
    (14, 56, 1, 1, '2025-07-21', '2025-10-22', 21259, NULL, 3, 2762.50),  -- id 107, bil 56, returneret
    (37, 26, 1, 1, '2025-08-05', '2026-02-05', 43312, NULL, 6, 2161.25),  -- id 108, bil 26, returneret
    (21, 50, 1, 4, '2025-08-08', '2026-02-10', 21522, NULL, 6, 4322.50),  -- id 109, bil 50, returneret + skaderapport
    (31, 11, 2, 4, '2025-08-13', '2026-02-15', 15391, NULL, 6, 3190.42),  -- id 110, bil 11, returneret
    (32, 46, 1, 4, '2025-08-30', '2025-12-02', 36205, NULL, 3, 2870.83),  -- id 111, bil 46, returneret
    (9, 1, 1, 4, '2025-09-09', '2026-03-09', 52882, NULL, 6, 1440.83),  -- id 112, bil 1, returneret + skaderapport
    (13, 23, 1, 4, '2025-09-11', '2025-12-13', 21455, NULL, 3, 3575.00),  -- id 113, bil 23, returneret
    (28, 48, 1, 1, '2025-09-13', '2026-03-15', 31148, NULL, 6, 2109.79),  -- id 114, bil 48, returneret + skaderapport
    (41, 43, 2, 4, '2025-09-18', NULL, NULL, '2025-09-15', 3, 5850.00),  -- id 115, bil 43, annulleret
    (22, 43, 2, 4, '2025-09-25', '2026-03-22', 21730, NULL, 6, 5557.50),  -- id 116, bil 43, returneret + skaderapport
    (6, 18, 1, 2, '2025-10-03', '2025-12-31', 18025, NULL, 3, 4116.67),  -- id 117, bil 18, returneret
    (9, 17, 1, 1, '2025-10-07', '2026-01-07', 23072, NULL, 3, 2004.17),  -- id 118, bil 17, returneret
    (15, 36, 1, 4, '2025-10-17', '2026-04-14', 9274, NULL, 6, 4425.42),  -- id 119, bil 36, returneret
    (8, 10, 1, 4, '2025-10-26', '2026-01-24', 80749, NULL, 3, 1625.00),  -- id 120, bil 10, returneret
    (20, 22, 1, 4, '2025-10-28', '2026-04-26', 11347, NULL, 6, 2624.38),  -- id 121, bil 22, returneret + skaderapport
    (26, 42, 2, 4, '2025-11-15', NULL, NULL, '2025-11-10', 6, 3859.38),  -- id 122, bil 42, annulleret
    (17, 54, 1, 4, '2025-12-03', '2026-12-03', 52800, NULL, 12, 3217.50),  -- id 123, bil 54, returneret
    (9, 46, 1, 4, '2026-01-01', '2026-03-31', 40928, NULL, 3, 2870.83),  -- id 124, bil 46, returneret
    (31, 39, 1, 1, '2026-01-26', '2026-04-24', 32605, NULL, 3, 3412.50),  -- id 125, bil 39, returneret
    (34, 10, 1, 1, '2026-02-23', NULL, NULL, '2026-02-21', 3, 1625.00),  -- id 126, bil 10, annulleret
    (32, 26, 1, 4, '2026-03-07', '2026-06-04', 48510, NULL, 3, 2275.00),  -- id 127, bil 26, returneret
    (40, 10, 1, 2, '2026-03-11', '2026-06-11', 92126, NULL, 3, 1625.00),  -- id 128, bil 10, returneret
    (6, 53, 1, 4, '2026-04-01', NULL, NULL, NULL, 12, 4485.00),  -- id 129, bil 53, kører
    (40, 33, 1, 4, '2026-04-10', NULL, NULL, '2026-04-07', 3, 3141.67),  -- id 130, bil 33, annulleret
    (39, 48, 1, 4, '2026-04-10', '2026-07-10', 34612, NULL, 3, 2220.83),  -- id 131, bil 48, returneret
    (1, 15, 3, 4, '2026-04-13', NULL, NULL, '2026-04-10', 12, 3510.00),  -- id 132, bil 15, annulleret
    (38, 46, 1, 4, '2026-05-04', NULL, NULL, '2026-04-29', 3, 2870.83),  -- id 133, bil 46, annulleret
    (8, 42, 2, 4, '2026-05-28', '2026-11-29', 35100, NULL, 6, 3859.38),  -- id 134, bil 42, returneret + skaderapport
    (22, 41, 2, 4, '2026-06-01', '2026-11-30', 29800, NULL, 6, 3293.33),  -- id 135, bil 41, returneret
    (6, 59, 1, 4, '2026-06-04', '2026-12-03', 36900, NULL, 6, 2006.88),  -- id 136, bil 59, returneret + skaderapport
    (18, 46, 1, 4, '2026-06-15', NULL, NULL, NULL, 12, 2583.75),  -- id 137, bil 46, kører
    (5, 56, 1, 4, '2026-07-01', '2026-11-26', 28100, NULL, 6, 2624.38),  -- id 138, bil 56, returneret + skaderapport
    (32, 55, 1, 4, '2026-08-04', NULL, NULL, '2026-08-01', 3, 3358.33),  -- id 139, bil 55, annulleret
    (36, 57, 1, 4, '2026-08-20', NULL, NULL, NULL, 6, 1801.04),  -- id 140, bil 57, kører
    (40, 50, 1, 4, '2026-08-30', '2026-11-30', 26300, NULL, 3, 4550.00),  -- id 141, bil 50, returneret + skaderapport
    (8, 45, 1, 4, '2026-09-01', NULL, NULL, NULL, 6, 3087.50),  -- id 142, bil 45, kører
    (7, 47, 1, 4, '2026-09-05', '2026-12-03', 15300, NULL, 3, 4658.33),  -- id 143, bil 47, returneret
    (35, 49, 1, 4, '2026-10-10', NULL, NULL, NULL, 6, 3550.63),  -- id 144, bil 49, kører
    (9, 48, 1, 2, '2026-11-01', NULL, NULL, NULL, 3, 2220.83),  -- id 145, bil 48, kører
    (33, 55, 1, 1, '2026-11-20', NULL, NULL, NULL, 6, 3190.42),  -- id 146, bil 55, kører
    (28, 51, 1, 4, '2026-12-01', NULL, NULL, NULL, 3, 3195.83),  -- id 147, bil 51, kører
    (15, 43, 2, 4, '2027-01-05', NULL, NULL, NULL, 12, 5265.00),  -- id 148, bil 43, ikke startet
    (22, 58, 1, 4, '2027-01-20', NULL, NULL, NULL, 3, 3466.67),  -- id 149, bil 58, ikke startet
    (1, 52, 1, 4, '2027-02-01', NULL, NULL, NULL, 6, 2881.67);  -- id 150, bil 52, ikke startet

-- 96 skaderapporter, alle færdige. Id 37-40: bilerne står UNDER_REPAIR (på værksted).
-- Kontrakt 123 (bil 54) og 143 (bil 47) har ingen rapport endnu, så de ligger i "Pending review".
INSERT INTO damage_report (contract_id, user_id, date, finished)
VALUES
    (34, 2, '2024-06-11', TRUE),  -- id 1, bil 25
    (43, 5, '2024-09-05', TRUE),  -- id 2, bil 60
    (48, 5, '2024-09-20', TRUE),  -- id 3, bil 52
    (55, 5, '2024-11-12', TRUE),  -- id 4, bil 45
    (60, 2, '2024-12-11', TRUE),  -- id 5, bil 32
    (47, 5, '2024-12-17', TRUE),  -- id 6, bil 49
    (49, 5, '2024-12-23', TRUE),  -- id 7, bil 8
    (61, 5, '2025-01-02', TRUE),  -- id 8, bil 12
    (69, 5, '2025-02-01', TRUE),  -- id 9, bil 13
    (70, 5, '2025-02-06', TRUE),  -- id 10, bil 38
    (32 , 5, '2025-03-03', TRUE),  -- id 11, bil 20
    (33, 5, '2025-03-07', TRUE),  -- id 12, bil 26
    (59, 5, '2025-03-12', TRUE),  -- id 13, bil 7
    (80, 5, '2025-04-03', TRUE),  -- id 14, bil 57
    (36, 5, '2025-04-04', TRUE),  -- id 15, bil 9
    (65, 5, '2025-04-07', TRUE),  -- id 16, bil 54
    (62, 5, '2025-04-09', TRUE),  -- id 17, bil 2
    (84, 5, '2025-04-15', TRUE),  -- id 18, bil 5
    (73, 5, '2025-05-27', TRUE),  -- id 19, bil 39
    (91, 5, '2025-06-28', TRUE),  -- id 20, bil 35
    (79, 5, '2025-06-30', TRUE),  -- id 21, bil 56
    (96, 5, '2025-07-08', TRUE),  -- id 22, bil 26
    (101, 5, '2025-07-31', TRUE),  -- id 23, bil 2
    (90, 5, '2025-09-09', TRUE),  -- id 24, bil 38
    (105, 5, '2025-09-13', TRUE),  -- id 25, bil 27
    (92, 5, '2025-10-01', TRUE),  -- id 26, bil 10
    (94, 5, '2025-10-04', TRUE),  -- id 27, bil 20
    (98, 5, '2025-10-14', TRUE),  -- id 28, bil 29
    (99, 5, '2025-10-27', TRUE),  -- id 29, bil 16
    (106, 5, '2025-12-29', TRUE),  -- id 30, bil 39
    (109, 5, '2026-02-11', TRUE),  -- id 31, bil 50
    (112, 5, '2026-03-10', TRUE),  -- id 32, bil 1
    (114, 5, '2026-03-16', TRUE),  -- id 33, bil 48
    (116, 5, '2026-03-23', TRUE),  -- id 34, bil 43
    (95, 5, '2026-04-09', TRUE),  -- id 35, bil 7
    (121, 5, '2026-04-28', TRUE),  -- id 36, bil 22
    (138, 5, '2026-11-29', TRUE),  -- id 37, bil 56
    (134, 2, '2026-11-30', TRUE),  -- id 38, bil 42
    (141, 5, '2026-12-03', TRUE),  -- id 39, bil 50
    (136, 5, '2026-12-04', TRUE),  -- id 40, bil 59
    -- Id 41-96: gennemgået uden skader, bilen gik direkte tilbage til AVAILABLE
    (27, 5, '2024-05-08', TRUE),  -- id 41, bil 54, ingen skader
    (39, 5, '2024-07-05', TRUE),  -- id 42, bil 59, ingen skader
    (38, 5, '2024-07-07', TRUE),  -- id 43, bil 1, ingen skader
    (28, 2, '2024-08-14', TRUE),  -- id 44, bil 7, ingen skader
    (42, 5, '2024-08-21', TRUE),  -- id 45, bil 32, ingen skader
    (44, 5, '2024-09-10', TRUE),  -- id 46, bil 54, ingen skader
    (50, 5, '2024-10-01', TRUE),  -- id 47, bil 13, ingen skader
    (37, 5, '2024-10-03', TRUE),  -- id 48, bil 38, ingen skader
    (40, 5, '2024-11-04', TRUE),  -- id 49, bil 53, ingen skader
    (41, 2, '2024-11-08', TRUE),  -- id 50, bil 41, ingen skader
    (56, 5, '2024-11-24', TRUE),  -- id 51, bil 3, ingen skader
    (58, 5, '2024-12-04', TRUE),  -- id 52, bil 57, ingen skader
    (45, 5, '2024-12-11', TRUE),  -- id 53, bil 31, ingen skader
    (51, 5, '2025-01-08', TRUE),  -- id 54, bil 25, ingen skader
    (68, 5, '2025-01-22', TRUE),  -- id 55, bil 6, ingen skader
    (53, 2, '2025-02-10', TRUE),  -- id 56, bil 40, ingen skader
    (57, 5, '2025-02-28', TRUE),  -- id 57, bil 35, ingen skader
    (30, 5, '2025-03-04', TRUE),  -- id 58, bil 10, ingen skader
    (77, 5, '2025-03-13', TRUE),  -- id 59, bil 29, ingen skader
    (35, 5, '2025-03-24', TRUE),  -- id 60, bil 37, ingen skader
    (63, 5, '2025-04-08', TRUE),  -- id 61, bil 28, ingen skader
    (66, 2, '2025-04-14', TRUE),  -- id 62, bil 52, ingen skader
    (85, 5, '2025-04-14', TRUE),  -- id 63, bil 19, ingen skader
    (71, 5, '2025-05-18', TRUE),  -- id 64, bil 27, ingen skader
    (46, 5, '2025-06-17', TRUE),  -- id 65, bil 24, ingen skader
    (97, 5, '2025-07-10', TRUE),  -- id 66, bil 50, ingen skader
    (86, 5, '2025-07-28', TRUE),  -- id 67, bil 31, ingen skader
    (54, 2, '2025-08-09', TRUE),  -- id 68, bil 1, ingen skader
    (88, 5, '2025-08-15', TRUE),  -- id 69, bil 48, ingen skader
    (89, 5, '2025-09-09', TRUE),  -- id 70, bil 17, ingen skader
    (67, 5, '2025-10-19', TRUE),  -- id 71, bil 42, ingen skader
    (107, 5, '2025-10-24', TRUE),  -- id 72, bil 56, ingen skader
    (100, 5, '2025-10-31', TRUE),  -- id 73, bil 34, ingen skader
    (72, 2, '2025-11-15', TRUE),  -- id 74, bil 51, ingen skader
    (103, 5, '2025-11-16', TRUE),  -- id 75, bil 19, ingen skader
    (75, 5, '2025-11-30', TRUE),  -- id 76, bil 53, ingen skader
    (111, 5, '2025-12-02', TRUE),  -- id 77, bil 46, ingen skader
    (76, 5, '2025-12-03', TRUE),  -- id 78, bil 30, ingen skader
    (104, 5, '2025-12-03', TRUE),  -- id 79, bil 47, ingen skader
    (113, 2, '2025-12-15', TRUE),  -- id 80, bil 23, ingen skader
    (78, 5, '2025-12-20', TRUE),  -- id 81, bil 3, ingen skader
    (117, 5, '2025-12-31', TRUE),  -- id 82, bil 18, ingen skader
    (118, 5, '2026-01-08', TRUE),  -- id 83, bil 17, ingen skader
    (120, 5, '2026-01-24', TRUE),  -- id 84, bil 10, ingen skader
    (87, 5, '2026-01-27', TRUE),  -- id 85, bil 12, ingen skader
    (108, 2, '2026-02-05', TRUE),  -- id 86, bil 26, ingen skader
    (110, 5, '2026-02-17', TRUE),  -- id 87, bil 11, ingen skader
    (124, 5, '2026-04-01', TRUE),  -- id 88, bil 46, ingen skader
    (93, 5, '2026-04-06', TRUE),  -- id 89, bil 44, ingen skader
    (119, 5, '2026-04-16', TRUE),  -- id 90, bil 36, ingen skader
    (125, 5, '2026-04-26', TRUE),  -- id 91, bil 39, ingen skader
    (102, 2, '2026-05-06', TRUE),  -- id 92, bil 57, ingen skader
    (127, 5, '2026-06-05', TRUE),  -- id 93, bil 26, ingen skader
    (128, 5, '2026-06-13', TRUE),  -- id 94, bil 10, ingen skader
    (131, 5, '2026-07-12', TRUE),  -- id 95, bil 48, ingen skader
    (135, 5, '2026-11-30', TRUE);  -- id 96, bil 41, ingen skader

INSERT INTO damage (damage_report_id, description, repair_cost)
VALUES
    (1, 'Ny forrude', 3000.00),  -- rapport 1
    (2, 'Knækket sidespejl', 2400.00),  -- rapport 2
    (2, 'Bule i fordør', 2200.00),  -- rapport 2
    (3, 'Knækket sidespejl', 2400.00),  -- rapport 3
    (3, 'Bule i fordør', 2200.00),  -- rapport 3
    (3, 'Bule i bagklap', 2600.00),  -- rapport 3
    (3, 'Flænge i førersæde', 1600.00),  -- rapport 3
    (4, 'Ridse i bagkofanger', 900.00),  -- rapport 4
    (4, 'Brændemærke i loftbeklædning', 1100.00),  -- rapport 4
    (5, 'Skadet dæk', 1300.00),  -- rapport 5
    (5, 'Bule i fordør', 2200.00),  -- rapport 5
    (6, 'Stenslag i forrude', 650.00),  -- rapport 6
    (6, 'Revnet baglygte', 1800.00),  -- rapport 6
    (7, 'Stenslag i forrude', 650.00),  -- rapport 7
    (8, 'Brændemærke i loftbeklædning', 1100.00),  -- rapport 8
    (8, 'Bule i fordør', 2200.00),  -- rapport 8
    (9, 'Lakfelt, højre bagskærm', 1500.00),  -- rapport 9
    (9, 'Bule i bagklap', 2600.00),  -- rapport 9
    (10, 'Røglugt, rensning af kabine', 2500.00),  -- rapport 10
    (10, 'Bule i bagklap', 2600.00),  -- rapport 10
    (11, 'Brændemærke i loftbeklædning', 1100.00),  -- rapport 11
    (12, 'Bule i fordør', 2200.00),  -- rapport 12
    (12, 'Manglende reservenøgle', 1900.00),  -- rapport 12
    (12, 'Stenslag i forrude', 650.00),  -- rapport 12
    (12, 'Brændemærke i loftbeklædning', 1100.00),  -- rapport 12
    (13, 'Bule i bagklap', 2600.00),  -- rapport 13
    (14, 'Bule i bagklap', 2600.00),  -- rapport 14
    (14, 'Manglende reservenøgle', 1900.00),  -- rapport 14
    (15, 'Bule i bagklap', 2600.00),  -- rapport 15
    (15, 'Røglugt, rensning af kabine', 2500.00),  -- rapport 15
    (15, 'Ny forrude', 3000.00),  -- rapport 15
    (16, 'Bule i bagklap', 2600.00),  -- rapport 16
    (16, 'Lakfelt, bagklap', 1500.00),  -- rapport 16
    (16, 'Bule i fordør', 2200.00),  -- rapport 16
    (17, 'Ridse i bagkofanger', 900.00),  -- rapport 17
    (17, 'Skadet dæk', 1300.00),  -- rapport 17
    (17, 'Overkørte kilometer (1300 km x 0,75 kr.)', 975.00),  -- rapport 17
    (18, 'Skadet dæk', 1300.00),  -- rapport 18
    (18, 'Revnet baglygte', 1800.00),  -- rapport 18
    (19, 'Manglende reservenøgle', 1900.00),  -- rapport 19
    (20, 'Flænge i førersæde', 1600.00),  -- rapport 20
    (20, 'Manglende ladekabel', 2800.00),  -- rapport 20
    (21, 'Ny forrude', 3000.00),  -- rapport 21
    (21, 'Bule i fordør', 2200.00),  -- rapport 21
    (21, 'Knækket sidespejl', 2400.00),  -- rapport 21
    (21, 'Røglugt, rensning af kabine', 2500.00),  -- rapport 21
    (22, 'Manglende reservenøgle', 1900.00),  -- rapport 22
    (22, 'Ridset alufælg, højre bag', 400.00),  -- rapport 22
    (23, 'Manglende reservenøgle', 1900.00),  -- rapport 23
    (24, 'Bule i bagklap', 2600.00),  -- rapport 24
    (24, 'Skadet dæk', 1300.00),  -- rapport 24
    (24, 'Røglugt, rensning af kabine', 2500.00),  -- rapport 24
    (24, 'Revnet baglygte', 1800.00),  -- rapport 24
    (25, 'Flænge i førersæde', 1600.00),  -- rapport 25
    (25, 'Ridse i bagkofanger', 900.00),  -- rapport 25
    (25, 'Ridset alufælg, venstre for', 400.00),  -- rapport 25
    (25, 'Revnet baglygte', 1800.00),  -- rapport 25
    (26, 'Knækket sidespejl', 2400.00),  -- rapport 26
    (27, 'Bule i bagklap', 2600.00),  -- rapport 27
    (27, 'Bule i fordør', 2200.00),  -- rapport 27
    (27, 'Brændemærke i loftbeklædning', 1100.00),  -- rapport 27
    (28, 'Ridse i bagkofanger', 900.00),  -- rapport 28
    (28, 'Ridset alufælg, højre for', 400.00),  -- rapport 28
    (28, 'Bule i bagklap', 2600.00),  -- rapport 28
    (29, 'Flænge i førersæde', 1600.00),  -- rapport 29
    (29, 'Ridse i bagkofanger', 900.00),  -- rapport 29
    (30, 'Bule i bagklap', 2600.00),  -- rapport 30
    (30, 'Overkørte kilometer (3000 km x 0,75 kr.)', 2250.00),  -- rapport 30
    (31, 'Manglende ladekabel', 2800.00),  -- rapport 31
    (31, 'Skadet dæk', 1300.00),  -- rapport 31
    (32, 'Ridset alufælg, venstre for', 400.00),  -- rapport 32
    (32, 'Ny forrude', 3000.00),  -- rapport 32
    (33, 'Knækket sidespejl', 2400.00),  -- rapport 33
    (33, 'Ridset alufælg, venstre for', 400.00),  -- rapport 33
    (34, 'Ny forrude', 3000.00),  -- rapport 34
    (34, 'Revnet baglygte', 1800.00),  -- rapport 34
    (35, 'Skadet dæk', 1300.00),  -- rapport 35
    (35, 'Manglende ladekabel', 2800.00),  -- rapport 35
    (35, 'Flænge i førersæde', 1600.00),  -- rapport 35
    (36, 'Skadet dæk', 1300.00),  -- rapport 36
    (36, 'Ny forrude', 3000.00),  -- rapport 36
    (36, 'Revnet baglygte', 1800.00),  -- rapport 36
    (37, 'Knækket sidespejl', 2400.00),  -- rapport 37
    (37, 'Brændemærke i loftbeklædning', 1100.00),  -- rapport 37
    (37, 'Revnet baglygte', 1800.00),  -- rapport 37
    (37, 'Bule i fordør', 2200.00),  -- rapport 37
    (37, 'Overkørte kilometer (1500 km x 0,75 kr.)', 1125.00),  -- rapport 37
    (38, 'Knækket sidespejl', 2400.00),  -- rapport 38
    (39, 'Røglugt, rensning af kabine', 2500.00),  -- rapport 39
    (40, 'Ridse i bagkofanger', 900.00),  -- rapport 40
    (40, 'Flænge i førersæde', 1600.00),  -- rapport 40
    (40, 'Bule i bagklap', 2600.00);  -- rapport 40

-- Statushistorik. Alle rækker ligger før bilernes eksisterende rækker, så nuværende status er uændret for bil 1-40.
INSERT INTO car_status_log (car_id, changed_at, status)
VALUES
    (1, '2024-01-15 08:46:25', 'AVAILABLE'),  -- bil 1
    (1, '2024-03-27 16:58:16', 'RENTED'),  -- bil 1
    (1, '2024-07-05 08:08:34', 'RETURNED'),  -- bil 1
    (1, '2024-07-07 17:16:26', 'AVAILABLE'),  -- bil 1
    (1, '2024-07-29 08:05:06', 'RENTED'),  -- bil 1
    (1, '2024-07-30 10:44:57', 'AVAILABLE'),  -- bil 1
    (1, '2024-08-04 16:02:13', 'RENTED'),  -- bil 1
    (1, '2025-08-09 16:40:46', 'RETURNED'),  -- bil 1
    (1, '2025-08-10 14:47:02', 'AVAILABLE'),  -- bil 1
    (1, '2025-09-04 12:43:07', 'RENTED'),  -- bil 1
    (1, '2026-03-09 15:28:33', 'RETURNED'),  -- bil 1
    (1, '2026-03-10 17:39:35', 'UNDER_REPAIR'),  -- bil 1
    (1, '2026-03-17 15:14:59', 'AVAILABLE'),  -- bil 1
    (2, '2024-01-15 13:34:56', 'AVAILABLE'),  -- bil 2
    (2, '2024-09-30 12:27:25', 'RENTED'),  -- bil 2
    (2, '2025-04-07 11:31:20', 'RETURNED'),  -- bil 2
    (2, '2025-04-09 10:16:21', 'UNDER_REPAIR'),  -- bil 2
    (2, '2025-04-19 11:26:37', 'AVAILABLE'),  -- bil 2
    (2, '2025-04-27 08:29:24', 'RENTED'),  -- bil 2
    (2, '2025-07-31 17:27:25', 'RETURNED'),  -- bil 2
    (2, '2025-07-31 18:18:24', 'UNDER_REPAIR'),  -- bil 2
    (2, '2025-08-10 16:33:39', 'AVAILABLE'),  -- bil 2
    (3, '2024-01-15 16:00:47', 'AVAILABLE'),  -- bil 3
    (3, '2024-08-18 13:15:10', 'RENTED'),  -- bil 3
    (3, '2024-11-22 15:10:14', 'RETURNED'),  -- bil 3
    (3, '2024-11-24 12:14:30', 'AVAILABLE'),  -- bil 3
    (3, '2024-12-10 08:19:57', 'RENTED'),  -- bil 3
    (3, '2025-12-20 09:08:57', 'RETURNED'),  -- bil 3
    (3, '2025-12-22 16:19:10', 'AVAILABLE'),  -- bil 3
    (4, '2024-01-15 14:36:42', 'AVAILABLE'),  -- bil 4
    (5, '2024-01-15 10:00:10', 'AVAILABLE'),  -- bil 5
    (5, '2024-12-23 13:13:36', 'RENTED'),  -- bil 5
    (5, '2024-12-25 09:46:00', 'AVAILABLE'),  -- bil 5
    (5, '2025-01-05 15:54:04', 'RENTED'),  -- bil 5
    (5, '2025-04-14 14:40:36', 'RETURNED'),  -- bil 5
    (5, '2025-04-15 07:42:49', 'UNDER_REPAIR'),  -- bil 5
    (5, '2025-04-26 08:24:46', 'AVAILABLE'),  -- bil 5
    (6, '2024-01-15 17:09:34', 'AVAILABLE'),  -- bil 6
    (6, '2024-10-13 17:25:53', 'RENTED'),  -- bil 6
    (6, '2025-01-20 12:42:41', 'RETURNED'),  -- bil 6
    (6, '2025-01-22 13:11:30', 'AVAILABLE'),  -- bil 6
    (7, '2024-01-15 13:22:29', 'AVAILABLE'),  -- bil 7
    (7, '2024-02-07 17:49:12', 'RENTED'),  -- bil 7
    (7, '2024-08-13 16:02:30', 'RETURNED'),  -- bil 7
    (7, '2024-08-15 17:33:24', 'AVAILABLE'),  -- bil 7
    (7, '2024-09-06 15:18:17', 'RENTED'),  -- bil 7
    (7, '2025-03-11 08:15:06', 'RETURNED'),  -- bil 7
    (7, '2025-03-12 08:42:13', 'UNDER_REPAIR'),  -- bil 7
    (7, '2025-03-18 11:54:50', 'AVAILABLE'),  -- bil 7
    (7, '2025-04-01 15:37:50', 'RENTED'),  -- bil 7
    (7, '2026-04-07 08:10:59', 'RETURNED'),  -- bil 7
    (7, '2026-04-09 08:06:16', 'UNDER_REPAIR'),  -- bil 7
    (7, '2026-04-15 12:38:10', 'AVAILABLE'),  -- bil 7
    (8, '2024-02-01 17:31:16', 'AVAILABLE'),  -- bil 8
    (8, '2024-06-14 15:06:45', 'RENTED'),  -- bil 8
    (8, '2024-12-21 12:10:51', 'RETURNED'),  -- bil 8
    (8, '2024-12-23 14:01:23', 'UNDER_REPAIR'),  -- bil 8
    (8, '2025-01-01 13:19:01', 'AVAILABLE'),  -- bil 8
    (9, '2024-01-15 07:24:38', 'AVAILABLE'),  -- bil 9
    (9, '2024-03-26 15:24:17', 'RENTED'),  -- bil 9
    (9, '2025-04-04 13:28:15', 'RETURNED'),  -- bil 9
    (9, '2025-04-04 14:24:08', 'UNDER_REPAIR'),  -- bil 9
    (9, '2025-04-13 09:07:53', 'AVAILABLE'),  -- bil 9
    (10, '2024-01-15 15:59:14', 'AVAILABLE'),  -- bil 10
    (10, '2024-02-16 08:04:23', 'RENTED'),  -- bil 10
    (10, '2024-02-20 10:58:20', 'AVAILABLE'),  -- bil 10
    (10, '2024-02-26 12:13:57', 'RENTED'),  -- bil 10
    (10, '2025-03-04 09:21:16', 'RETURNED'),  -- bil 10
    (10, '2025-03-05 11:30:27', 'AVAILABLE'),  -- bil 10
    (10, '2025-03-28 14:14:36', 'RENTED'),  -- bil 10
    (10, '2025-09-30 14:07:01', 'RETURNED'),  -- bil 10
    (10, '2025-10-01 16:02:19', 'UNDER_REPAIR'),  -- bil 10
    (10, '2025-10-11 08:28:00', 'AVAILABLE'),  -- bil 10
    (10, '2025-10-18 10:01:42', 'RENTED'),  -- bil 10
    (10, '2026-01-24 15:10:37', 'RETURNED'),  -- bil 10
    (10, '2026-01-26 14:18:42', 'AVAILABLE'),  -- bil 10
    (10, '2026-02-13 17:00:08', 'RENTED'),  -- bil 10
    (10, '2026-02-21 12:03:28', 'AVAILABLE'),  -- bil 10
    (10, '2026-03-05 09:29:33', 'RENTED'),  -- bil 10
    (10, '2026-06-11 14:50:14', 'RETURNED'),  -- bil 10
    (10, '2026-06-13 17:00:59', 'AVAILABLE'),  -- bil 10
    (11, '2024-01-15 12:04:06', 'AVAILABLE'),  -- bil 11
    (11, '2025-08-08 14:33:36', 'RENTED'),  -- bil 11
    (11, '2026-02-15 13:31:52', 'RETURNED'),  -- bil 11
    (11, '2026-02-16 13:55:32', 'AVAILABLE'),  -- bil 11
    (12, '2024-01-15 11:12:02', 'AVAILABLE'),  -- bil 12
    (12, '2024-09-25 09:44:50', 'RENTED'),  -- bil 12
    (12, '2025-01-01 08:30:38', 'RETURNED'),  -- bil 12
    (12, '2025-01-02 10:12:28', 'UNDER_REPAIR'),  -- bil 12
    (12, '2025-01-05 09:45:15', 'AVAILABLE'),  -- bil 12
    (12, '2025-01-23 11:13:21', 'RENTED'),  -- bil 12
    (12, '2026-01-27 11:14:51', 'RETURNED'),  -- bil 12
    (12, '2026-01-28 07:13:10', 'AVAILABLE'),  -- bil 12
    (13, '2024-01-15 15:49:42', 'AVAILABLE'),  -- bil 13
    (13, '2024-06-25 17:43:28', 'RENTED'),  -- bil 13
    (13, '2024-09-29 10:19:10', 'RETURNED'),  -- bil 13
    (13, '2024-10-01 11:46:59', 'AVAILABLE'),  -- bil 13
    (13, '2024-10-25 12:07:56', 'RENTED'),  -- bil 13
    (13, '2025-02-01 07:04:28', 'RETURNED'),  -- bil 13
    (13, '2025-02-01 07:54:14', 'UNDER_REPAIR'),  -- bil 13
    (13, '2025-02-11 14:37:36', 'AVAILABLE'),  -- bil 13
    (14, '2024-02-01 16:43:54', 'AVAILABLE'),  -- bil 14
    (15, '2024-02-01 13:43:19', 'AVAILABLE'),  -- bil 15
    (15, '2026-04-06 17:18:35', 'RENTED'),  -- bil 15
    (15, '2026-04-10 12:48:00', 'AVAILABLE'),  -- bil 15
    (16, '2024-02-01 09:17:04', 'AVAILABLE'),  -- bil 16
    (16, '2025-04-16 16:23:03', 'RENTED'),  -- bil 16
    (16, '2025-10-27 07:58:58', 'RETURNED'),  -- bil 16
    (16, '2025-10-27 10:13:39', 'UNDER_REPAIR'),  -- bil 16
    (16, '2025-11-07 17:10:52', 'AVAILABLE'),  -- bil 16
    (17, '2024-01-15 14:08:34', 'AVAILABLE'),  -- bil 17
    (17, '2025-02-24 14:14:47', 'RENTED'),  -- bil 17
    (17, '2025-09-07 14:15:47', 'RETURNED'),  -- bil 17
    (17, '2025-09-09 14:10:29', 'AVAILABLE'),  -- bil 17
    (17, '2025-09-27 08:53:05', 'RENTED'),  -- bil 17
    (17, '2026-01-07 15:45:57', 'RETURNED'),  -- bil 17
    (17, '2026-01-08 14:17:23', 'AVAILABLE'),  -- bil 17
    (18, '2024-01-15 08:07:59', 'AVAILABLE'),  -- bil 18
    (18, '2025-09-24 10:28:11', 'RENTED'),  -- bil 18
    (18, '2025-12-31 08:13:33', 'RETURNED'),  -- bil 18
    (18, '2026-01-01 10:48:01', 'AVAILABLE'),  -- bil 18
    (19, '2024-02-01 15:01:16', 'AVAILABLE'),  -- bil 19
    (19, '2025-01-07 09:57:16', 'RENTED'),  -- bil 19
    (19, '2025-04-13 09:00:04', 'RETURNED'),  -- bil 19
    (19, '2025-04-15 13:11:25', 'AVAILABLE'),  -- bil 19
    (19, '2025-05-05 17:56:09', 'RENTED'),  -- bil 19
    (19, '2025-11-15 07:57:25', 'RETURNED'),  -- bil 19
    (19, '2025-11-16 08:51:49', 'AVAILABLE'),  -- bil 19
    (20, '2024-01-15 07:00:15', 'AVAILABLE'),  -- bil 20
    (20, '2024-02-22 17:19:04', 'RENTED'),  -- bil 20
    (20, '2024-02-23 09:45:13', 'AVAILABLE'),  -- bil 20
    (20, '2024-02-26 16:46:07', 'RENTED'),  -- bil 20
    (20, '2025-03-03 08:50:49', 'RETURNED'),  -- bil 20
    (20, '2025-03-03 10:40:06', 'UNDER_REPAIR'),  -- bil 20
    (20, '2025-03-13 07:27:51', 'AVAILABLE'),  -- bil 20
    (20, '2025-03-28 08:16:48', 'RENTED'),  -- bil 20
    (20, '2025-10-03 10:47:08', 'RETURNED'),  -- bil 20
    (20, '2025-10-04 13:50:56', 'UNDER_REPAIR'),  -- bil 20
    (20, '2025-10-12 09:42:15', 'AVAILABLE'),  -- bil 20
    (21, '2024-01-15 11:35:31', 'AVAILABLE'),  -- bil 21
    (22, '2024-02-01 13:19:26', 'AVAILABLE'),  -- bil 22
    (22, '2025-10-18 17:57:50', 'RENTED'),  -- bil 22
    (22, '2026-04-26 13:37:45', 'RETURNED'),  -- bil 22
    (22, '2026-04-28 15:37:53', 'UNDER_REPAIR'),  -- bil 22
    (22, '2026-05-07 09:14:10', 'AVAILABLE'),  -- bil 22
    (23, '2024-01-15 09:05:59', 'AVAILABLE'),  -- bil 23
    (23, '2025-09-04 15:53:06', 'RENTED'),  -- bil 23
    (23, '2025-12-13 15:28:59', 'RETURNED'),  -- bil 23
    (23, '2025-12-14 15:44:43', 'AVAILABLE'),  -- bil 23
    (24, '2024-02-01 15:48:28', 'AVAILABLE'),  -- bil 24
    (24, '2024-06-08 12:40:37', 'RENTED'),  -- bil 24
    (24, '2025-06-16 08:33:48', 'RETURNED'),  -- bil 24
    (24, '2025-06-18 09:37:24', 'AVAILABLE'),  -- bil 24
    (25, '2024-01-15 08:51:36', 'AVAILABLE'),  -- bil 25
    (25, '2024-03-01 13:14:14', 'RENTED'),  -- bil 25
    (25, '2024-06-09 11:49:11', 'RETURNED'),  -- bil 25
    (25, '2024-06-11 15:42:46', 'UNDER_REPAIR'),  -- bil 25
    (25, '2024-06-22 09:56:20', 'AVAILABLE'),  -- bil 25
    (25, '2024-07-04 16:23:58', 'RENTED'),  -- bil 25
    (25, '2025-01-08 07:25:13', 'RETURNED'),  -- bil 25
    (25, '2025-01-10 10:44:08', 'AVAILABLE'),  -- bil 25
    (26, '2024-01-15 16:36:59', 'AVAILABLE'),  -- bil 26
    (26, '2024-02-28 13:35:07', 'RENTED'),  -- bil 26
    (26, '2025-03-06 09:40:07', 'RETURNED'),  -- bil 26
    (26, '2025-03-07 16:53:17', 'UNDER_REPAIR'),  -- bil 26
    (26, '2025-03-17 07:29:32', 'AVAILABLE'),  -- bil 26
    (26, '2025-03-29 16:36:50', 'RENTED'),  -- bil 26
    (26, '2025-07-06 12:25:35', 'RETURNED'),  -- bil 26
    (26, '2025-07-08 08:39:24', 'UNDER_REPAIR'),  -- bil 26
    (26, '2025-07-11 11:45:12', 'AVAILABLE'),  -- bil 26
    (26, '2025-07-31 16:26:13', 'RENTED'),  -- bil 26
    (26, '2026-02-05 13:40:32', 'RETURNED'),  -- bil 26
    (26, '2026-02-06 10:02:27', 'AVAILABLE'),  -- bil 26
    (26, '2026-03-01 13:28:30', 'RENTED'),  -- bil 26
    (26, '2026-06-04 11:03:20', 'RETURNED'),  -- bil 26
    (26, '2026-06-05 16:41:43', 'AVAILABLE'),  -- bil 26
    (27, '2024-01-15 16:51:32', 'AVAILABLE'),  -- bil 27
    (27, '2024-11-08 16:09:04', 'RENTED'),  -- bil 27
    (27, '2025-05-16 13:00:04', 'RETURNED'),  -- bil 27
    (27, '2025-05-18 11:03:37', 'AVAILABLE'),  -- bil 27
    (27, '2025-06-11 10:33:09', 'RENTED'),  -- bil 27
    (27, '2025-09-13 11:21:28', 'RETURNED'),  -- bil 27
    (27, '2025-09-13 13:20:52', 'UNDER_REPAIR'),  -- bil 27
    (27, '2025-09-17 11:07:39', 'AVAILABLE'),  -- bil 27
    (28, '2024-01-15 10:38:21', 'AVAILABLE'),  -- bil 28
    (28, '2024-09-27 16:25:23', 'RENTED'),  -- bil 28
    (28, '2025-04-08 15:58:14', 'RETURNED'),  -- bil 28
    (28, '2025-04-10 13:28:22', 'AVAILABLE'),  -- bil 28
    (29, '2024-01-15 07:31:39', 'AVAILABLE'),  -- bil 29
    (29, '2024-12-05 07:30:30', 'RENTED'),  -- bil 29
    (29, '2025-03-11 12:05:11', 'RETURNED'),  -- bil 29
    (29, '2025-03-12 15:35:48', 'AVAILABLE'),  -- bil 29
    (29, '2025-04-03 11:43:05', 'RENTED'),  -- bil 29
    (29, '2025-10-12 10:31:30', 'RETURNED'),  -- bil 29
    (29, '2025-10-14 13:16:02', 'UNDER_REPAIR'),  -- bil 29
    (29, '2025-10-18 15:08:29', 'AVAILABLE'),  -- bil 29
    (30, '2024-01-15 13:21:46', 'AVAILABLE'),  -- bil 30
    (30, '2024-11-30 13:38:16', 'RENTED'),  -- bil 30
    (30, '2025-12-02 08:27:58', 'RETURNED'),  -- bil 30
    (30, '2025-12-04 11:00:48', 'AVAILABLE'),  -- bil 30
    (31, '2024-01-15 08:51:34', 'AVAILABLE'),  -- bil 31
    (31, '2024-06-06 11:07:46', 'RENTED'),  -- bil 31
    (31, '2024-12-11 15:33:27', 'RETURNED'),  -- bil 31
    (31, '2024-12-12 10:34:51', 'AVAILABLE'),  -- bil 31
    (31, '2024-12-31 13:08:53', 'RENTED'),  -- bil 31
    (31, '2025-01-08 10:43:13', 'AVAILABLE'),  -- bil 31
    (31, '2025-01-20 15:47:11', 'RENTED'),  -- bil 31
    (31, '2025-07-26 07:02:05', 'RETURNED'),  -- bil 31
    (31, '2025-07-28 15:43:42', 'AVAILABLE'),  -- bil 31
    (32, '2024-01-15 13:15:44', 'AVAILABLE'),  -- bil 32
    (32, '2024-05-14 08:32:36', 'RENTED'),  -- bil 32
    (32, '2024-08-21 09:10:58', 'RETURNED'),  -- bil 32
    (32, '2024-08-22 14:04:23', 'AVAILABLE'),  -- bil 32
    (32, '2024-09-08 10:37:42', 'RENTED'),  -- bil 32
    (32, '2024-12-11 15:42:08', 'RETURNED'),  -- bil 32
    (32, '2024-12-11 16:40:52', 'UNDER_REPAIR'),  -- bil 32
    (32, '2024-12-19 14:53:57', 'AVAILABLE'),  -- bil 32
    (33, '2024-02-01 13:03:11', 'AVAILABLE'),  -- bil 33
    (33, '2026-04-02 08:34:45', 'RENTED'),  -- bil 33
    (33, '2026-04-07 14:12:21', 'AVAILABLE'),  -- bil 33
    (34, '2024-01-15 15:25:53', 'AVAILABLE'),  -- bil 34
    (34, '2025-04-19 14:18:25', 'RENTED'),  -- bil 34
    (34, '2025-10-30 08:32:45', 'RETURNED'),  -- bil 34
    (34, '2025-10-31 09:53:30', 'AVAILABLE'),  -- bil 34
    (35, '2024-01-15 10:05:41', 'AVAILABLE'),  -- bil 35
    (35, '2024-08-20 09:18:45', 'RENTED'),  -- bil 35
    (35, '2025-02-28 07:30:05', 'RETURNED'),  -- bil 35
    (35, '2025-03-02 09:45:05', 'AVAILABLE'),  -- bil 35
    (35, '2025-03-21 17:45:19', 'RENTED'),  -- bil 35
    (35, '2025-06-27 15:28:17', 'RETURNED'),  -- bil 35
    (35, '2025-06-28 09:39:39', 'UNDER_REPAIR'),  -- bil 35
    (35, '2025-07-06 17:50:50', 'AVAILABLE'),  -- bil 35
    (36, '2024-02-01 15:38:07', 'AVAILABLE'),  -- bil 36
    (36, '2025-10-11 13:22:44', 'RENTED'),  -- bil 36
    (36, '2026-04-14 09:50:17', 'RETURNED'),  -- bil 36
    (36, '2026-04-16 16:59:16', 'AVAILABLE'),  -- bil 36
    (37, '2024-02-01 16:58:52', 'AVAILABLE'),  -- bil 37
    (37, '2024-03-14 09:23:04', 'RENTED'),  -- bil 37
    (37, '2025-03-22 07:23:22', 'RETURNED'),  -- bil 37
    (37, '2025-03-23 07:15:33', 'AVAILABLE'),  -- bil 37
    (38, '2024-01-15 08:52:15', 'AVAILABLE'),  -- bil 38
    (38, '2024-03-31 16:35:10', 'RENTED'),  -- bil 38
    (38, '2024-10-02 09:32:05', 'RETURNED'),  -- bil 38
    (38, '2024-10-03 14:53:50', 'AVAILABLE'),  -- bil 38
    (38, '2024-10-29 10:32:46', 'RENTED'),  -- bil 38
    (38, '2025-02-04 10:50:30', 'RETURNED'),  -- bil 38
    (38, '2025-02-06 07:30:34', 'UNDER_REPAIR'),  -- bil 38
    (38, '2025-02-15 11:35:04', 'AVAILABLE'),  -- bil 38
    (38, '2025-02-26 10:52:24', 'RENTED'),  -- bil 38
    (38, '2025-09-07 12:19:59', 'RETURNED'),  -- bil 38
    (38, '2025-09-09 16:07:24', 'UNDER_REPAIR'),  -- bil 38
    (38, '2025-09-14 11:22:43', 'AVAILABLE'),  -- bil 38
    (39, '2024-01-15 17:40:32', 'AVAILABLE'),  -- bil 39
    (39, '2024-11-26 12:56:04', 'RENTED'),  -- bil 39
    (39, '2025-05-27 11:43:17', 'RETURNED'),  -- bil 39
    (39, '2025-05-27 14:21:55', 'UNDER_REPAIR'),  -- bil 39
    (39, '2025-06-01 14:37:40', 'AVAILABLE'),  -- bil 39
    (39, '2025-06-23 09:23:10', 'RENTED'),  -- bil 39
    (39, '2025-12-29 08:06:31', 'RETURNED'),  -- bil 39
    (39, '2025-12-29 09:53:07', 'UNDER_REPAIR'),  -- bil 39
    (39, '2026-01-07 15:20:26', 'AVAILABLE'),  -- bil 39
    (39, '2026-01-16 17:37:10', 'RENTED'),  -- bil 39
    (39, '2026-04-24 16:24:26', 'RETURNED'),  -- bil 39
    (39, '2026-04-25 14:39:26', 'AVAILABLE'),  -- bil 39
    (40, '2024-01-15 16:07:56', 'AVAILABLE'),  -- bil 40
    (40, '2024-07-30 09:22:49', 'RENTED'),  -- bil 40
    (40, '2025-02-08 16:40:53', 'RETURNED'),  -- bil 40
    (40, '2025-02-10 09:45:50', 'AVAILABLE'),  -- bil 40
    (41, '2024-01-15 16:31:48', 'AVAILABLE'),  -- bil 41
    (41, '2024-04-27 16:17:39', 'RENTED'),  -- bil 41
    (41, '2024-11-06 07:20:25', 'RETURNED'),  -- bil 41
    (41, '2024-11-08 15:00:44', 'AVAILABLE'),  -- bil 41
    (41, '2024-11-27 10:20:00', 'RENTED'),  -- bil 41
    (41, '2024-11-29 07:04:17', 'AVAILABLE'),  -- bil 41
    (42, '2024-01-15 09:43:37', 'AVAILABLE'),  -- bil 42
    (42, '2024-09-26 10:08:14', 'RENTED'),  -- bil 42
    (42, '2024-10-05 09:34:37', 'AVAILABLE'),  -- bil 42
    (42, '2024-10-16 15:37:10', 'RENTED'),  -- bil 42
    (42, '2025-10-18 09:11:26', 'RETURNED'),  -- bil 42
    (42, '2025-10-20 17:07:49', 'AVAILABLE'),  -- bil 42
    (42, '2025-11-06 08:07:27', 'RENTED'),  -- bil 42
    (42, '2025-11-10 12:56:03', 'AVAILABLE'),  -- bil 42
    (43, '2024-01-15 16:26:10', 'AVAILABLE'),  -- bil 43
    (43, '2025-09-14 16:39:41', 'RENTED'),  -- bil 43
    (43, '2025-09-15 17:06:41', 'AVAILABLE'),  -- bil 43
    (43, '2025-09-21 15:47:00', 'RENTED'),  -- bil 43
    (43, '2026-03-22 08:55:53', 'RETURNED'),  -- bil 43
    (43, '2026-03-23 17:11:59', 'UNDER_REPAIR'),  -- bil 43
    (43, '2026-03-27 08:02:03', 'AVAILABLE'),  -- bil 43
    (44, '2024-02-01 11:31:25', 'AVAILABLE'),  -- bil 44
    (44, '2025-03-31 10:28:57', 'RENTED'),  -- bil 44
    (44, '2026-04-06 12:02:28', 'RETURNED'),  -- bil 44
    (44, '2026-04-08 07:46:05', 'AVAILABLE'),  -- bil 44
    (45, '2024-02-01 08:46:45', 'AVAILABLE'),  -- bil 45
    (45, '2024-08-05 16:14:33', 'RENTED'),  -- bil 45
    (45, '2024-11-12 15:13:53', 'RETURNED'),  -- bil 45
    (45, '2024-11-12 17:57:16', 'UNDER_REPAIR'),  -- bil 45
    (45, '2024-11-18 07:30:26', 'AVAILABLE'),  -- bil 45
    (46, '2024-01-15 08:09:12', 'AVAILABLE'),  -- bil 46
    (46, '2025-08-25 15:04:08', 'RENTED'),  -- bil 46
    (46, '2025-12-02 12:55:39', 'RETURNED'),  -- bil 46
    (46, '2025-12-04 16:12:11', 'AVAILABLE'),  -- bil 46
    (46, '2025-12-27 16:19:25', 'RENTED'),  -- bil 46
    (46, '2026-03-31 10:37:48', 'RETURNED'),  -- bil 46
    (46, '2026-04-01 12:02:45', 'AVAILABLE'),  -- bil 46
    (46, '2026-04-26 15:14:04', 'RENTED'),  -- bil 46
    (46, '2026-04-29 16:15:02', 'AVAILABLE'),  -- bil 46
    (47, '2024-02-01 16:42:29', 'AVAILABLE'),  -- bil 47
    (47, '2025-05-25 15:42:08', 'RENTED'),  -- bil 47
    (47, '2025-12-01 16:14:36', 'RETURNED'),  -- bil 47
    (47, '2025-12-03 11:30:30', 'AVAILABLE'),  -- bil 47
    (48, '2024-01-15 16:31:29', 'AVAILABLE'),  -- bil 48
    (48, '2025-02-07 11:43:32', 'RENTED'),  -- bil 48
    (48, '2025-08-14 17:11:08', 'RETURNED'),  -- bil 48
    (48, '2025-08-16 10:41:16', 'AVAILABLE'),  -- bil 48
    (48, '2025-09-03 15:08:49', 'RENTED'),  -- bil 48
    (48, '2026-03-15 09:29:47', 'RETURNED'),  -- bil 48
    (48, '2026-03-16 14:35:04', 'UNDER_REPAIR'),  -- bil 48
    (48, '2026-03-26 09:12:50', 'AVAILABLE'),  -- bil 48
    (48, '2026-04-03 14:08:33', 'RENTED'),  -- bil 48
    (48, '2026-07-10 15:02:54', 'RETURNED'),  -- bil 48
    (48, '2026-07-11 12:45:08', 'AVAILABLE'),  -- bil 48
    (49, '2024-02-01 08:19:14', 'AVAILABLE'),  -- bil 49
    (49, '2024-06-08 11:22:50', 'RENTED'),  -- bil 49
    (49, '2024-12-17 14:47:51', 'RETURNED'),  -- bil 49
    (49, '2024-12-17 15:17:49', 'UNDER_REPAIR'),  -- bil 49
    (49, '2024-12-23 10:52:18', 'AVAILABLE'),  -- bil 49
    (49, '2025-01-05 12:30:42', 'RENTED'),  -- bil 49
    (49, '2025-01-09 09:13:38', 'AVAILABLE'),  -- bil 49
    (50, '2024-01-15 09:48:41', 'AVAILABLE'),  -- bil 50
    (50, '2025-03-31 13:39:58', 'RENTED'),  -- bil 50
    (50, '2025-07-09 09:36:10', 'RETURNED'),  -- bil 50
    (50, '2025-07-10 11:36:27', 'AVAILABLE'),  -- bil 50
    (50, '2025-07-30 09:29:55', 'RENTED'),  -- bil 50
    (50, '2026-02-10 15:30:53', 'RETURNED'),  -- bil 50
    (50, '2026-02-11 10:59:50', 'UNDER_REPAIR'),  -- bil 50
    (50, '2026-02-17 08:42:48', 'AVAILABLE'),  -- bil 50
    (51, '2024-02-01 14:15:00', 'AVAILABLE'),  -- bil 51
    (51, '2024-11-07 15:52:13', 'RENTED'),  -- bil 51
    (51, '2025-11-15 09:57:48', 'RETURNED'),  -- bil 51
    (51, '2025-11-16 11:04:21', 'AVAILABLE'),  -- bil 51
    (52, '2024-01-15 09:56:21', 'AVAILABLE'),  -- bil 52
    (52, '2024-06-10 14:51:20', 'RENTED'),  -- bil 52
    (52, '2024-09-18 16:23:10', 'RETURNED'),  -- bil 52
    (52, '2024-09-20 14:21:04', 'UNDER_REPAIR'),  -- bil 52
    (52, '2024-09-25 13:10:24', 'AVAILABLE'),  -- bil 52
    (52, '2024-10-12 14:40:08', 'RENTED'),  -- bil 52
    (52, '2025-04-14 10:33:48', 'RETURNED'),  -- bil 52
    (52, '2025-04-16 13:29:31', 'AVAILABLE'),  -- bil 52
    (53, '2024-01-15 12:47:54', 'AVAILABLE'),  -- bil 53
    (53, '2024-04-24 08:40:42', 'RENTED'),  -- bil 53
    (53, '2024-11-03 13:39:43', 'RETURNED'),  -- bil 53
    (53, '2024-11-05 07:21:16', 'AVAILABLE'),  -- bil 53
    (53, '2024-11-26 13:09:09', 'RENTED'),  -- bil 53
    (53, '2025-11-30 17:05:10', 'RETURNED'),  -- bil 53
    (53, '2025-12-01 15:20:59', 'AVAILABLE'),  -- bil 53
    (54, '2024-01-15 15:01:05', 'AVAILABLE'),  -- bil 54
    (54, '2024-02-04 07:19:45', 'RENTED'),  -- bil 54
    (54, '2024-05-08 13:59:48', 'RETURNED'),  -- bil 54
    (54, '2024-05-10 13:02:05', 'AVAILABLE'),  -- bil 54
    (54, '2024-06-02 16:25:10', 'RENTED'),  -- bil 54
    (54, '2024-09-08 12:22:42', 'RETURNED'),  -- bil 54
    (54, '2024-09-10 16:19:31', 'AVAILABLE'),  -- bil 54
    (54, '2024-10-03 08:10:13', 'RENTED'),  -- bil 54
    (54, '2025-04-06 09:03:15', 'RETURNED'),  -- bil 54
    (54, '2025-04-07 11:09:38', 'UNDER_REPAIR'),  -- bil 54
    (54, '2025-04-13 08:54:26', 'AVAILABLE'),  -- bil 54
    (55, '2024-02-01 08:31:49', 'AVAILABLE'),  -- bil 55
    (55, '2026-07-31 11:50:04', 'RENTED'),  -- bil 55
    (55, '2026-08-01 11:57:00', 'AVAILABLE'),  -- bil 55
    (56, '2024-02-01 07:43:14', 'AVAILABLE'),  -- bil 56
    (56, '2024-12-24 10:18:18', 'RENTED'),  -- bil 56
    (56, '2025-06-28 11:55:23', 'RETURNED'),  -- bil 56
    (56, '2025-06-30 09:21:30', 'UNDER_REPAIR'),  -- bil 56
    (56, '2025-07-11 14:41:12', 'AVAILABLE'),  -- bil 56
    (56, '2025-07-17 11:42:28', 'RENTED'),  -- bil 56
    (56, '2025-10-22 14:23:24', 'RETURNED'),  -- bil 56
    (56, '2025-10-23 09:43:08', 'AVAILABLE'),  -- bil 56
    (57, '2024-01-15 16:46:06', 'AVAILABLE'),  -- bil 57
    (57, '2024-08-24 16:22:16', 'RENTED'),  -- bil 57
    (57, '2024-12-03 17:23:14', 'RETURNED'),  -- bil 57
    (57, '2024-12-05 16:00:14', 'AVAILABLE'),  -- bil 57
    (57, '2024-12-25 12:57:13', 'RENTED'),  -- bil 57
    (57, '2025-04-03 08:37:42', 'RETURNED'),  -- bil 57
    (57, '2025-04-03 10:03:54', 'UNDER_REPAIR'),  -- bil 57
    (57, '2025-04-09 08:02:50', 'AVAILABLE'),  -- bil 57
    (57, '2025-04-28 10:20:15', 'RENTED'),  -- bil 57
    (57, '2026-05-06 14:44:33', 'RETURNED'),  -- bil 57
    (57, '2026-05-07 08:19:05', 'AVAILABLE'),  -- bil 57
    (58, '2024-01-15 11:53:44', 'AVAILABLE'),  -- bil 58
    (59, '2024-01-15 07:18:23', 'AVAILABLE'),  -- bil 59
    (59, '2024-03-31 08:36:44', 'RENTED'),  -- bil 59
    (59, '2024-07-05 11:44:35', 'RETURNED'),  -- bil 59
    (59, '2024-07-06 08:31:28', 'AVAILABLE'),  -- bil 59
    (60, '2024-02-01 11:02:55', 'AVAILABLE'),  -- bil 60
    (60, '2024-05-31 08:12:46', 'RENTED'),  -- bil 60
    (60, '2024-09-04 11:48:51', 'RETURNED'),  -- bil 60
    (60, '2024-09-05 09:12:54', 'UNDER_REPAIR'),  -- bil 60
    (60, '2024-09-13 15:15:38', 'AVAILABLE'),  -- bil 60
    (41, '2026-05-28 07:12:36', 'RENTED'),  -- bil 41
    (41, '2026-11-30 13:10:26', 'RETURNED'),  -- bil 41
    (42, '2026-05-21 17:04:05', 'RENTED'),  -- bil 42
    (42, '2026-11-29 14:36:18', 'RETURNED'),  -- bil 42
    (42, '2026-11-30 11:52:34', 'UNDER_REPAIR'),  -- bil 42
    (43, '2026-12-03 09:21:08', 'RENTED'),  -- bil 43
    (44, '2026-08-01 07:47:11', 'AVAILABLE'),  -- bil 44
    (45, '2026-08-24 16:35:31', 'RENTED'),  -- bil 45
    (46, '2026-06-07 11:20:26', 'RENTED'),  -- bil 46
    (47, '2026-08-30 08:59:33', 'RENTED'),  -- bil 47
    (47, '2026-12-03 09:56:20', 'RETURNED'),  -- bil 47
    (48, '2026-10-28 11:46:03', 'RENTED'),  -- bil 48
    (49, '2026-10-07 07:55:01', 'RENTED'),  -- bil 49
    (50, '2026-08-22 10:17:51', 'RENTED'),  -- bil 50
    (50, '2026-11-30 10:40:23', 'RETURNED'),  -- bil 50
    (50, '2026-12-03 12:40:46', 'UNDER_REPAIR'),  -- bil 50
    (51, '2026-11-24 12:33:08', 'RENTED'),  -- bil 51
    (52, '2026-12-05 16:40:05', 'RENTED'),  -- bil 52
    (53, '2026-03-29 10:44:51', 'RENTED'),  -- bil 53
    (54, '2025-11-26 12:16:42', 'RENTED'),  -- bil 54
    (54, '2026-12-03 15:06:48', 'RETURNED'),  -- bil 54
    (55, '2026-11-16 16:06:13', 'RENTED'),  -- bil 55
    (56, '2026-06-27 10:14:18', 'RENTED'),  -- bil 56
    (56, '2026-11-26 11:55:28', 'RETURNED'),  -- bil 56
    (56, '2026-11-29 13:19:01', 'UNDER_REPAIR'),  -- bil 56
    (57, '2026-08-17 07:19:50', 'RENTED'),  -- bil 57
    (58, '2026-12-03 11:33:33', 'RENTED'),  -- bil 58
    (59, '2026-05-30 07:40:21', 'RENTED'),  -- bil 59
    (59, '2026-12-03 07:16:45', 'RETURNED'),  -- bil 59
    (59, '2026-12-04 07:20:08', 'UNDER_REPAIR'),  -- bil 59
    (60, '2026-08-01 16:12:18', 'AVAILABLE');  -- bil 60


-- ============================================================
-- SPILLETS EKSTRA RÆKKER (kun i Back To the Code, ikke i projektet)
-- Kanttilfælde til SQL-øvelserne: et ubrugt postnummer, en deaktiveret bruger,
-- en bil, der aldrig har været udlejet (og nu er solgt), og en skaderapport, der ikke er færdig.
-- ============================================================
INSERT INTO zip_code(zip_code, city) VALUES ('6700', 'Esbjerg'); -- id 23, bruges af ingen

INSERT INTO user (first_name, last_name, username, password_hash, role, active)
VALUES ('Ida', 'Iversen', 'ida', 'x', 'DATA_REGISTRATION', FALSE); -- id 6, deaktiveret

INSERT INTO car (vin, trim_level, mileage, base_price, co2_emission, license_plate, current_location_id, brand, model, year)
VALUES ('WF0DXXGAKDKA12345', 'Titanium', 132000, 95000.00, 118.0, 'UV01234', 2, 'Ford', 'Fiesta 1.0 EcoBoost 100 HK', 2018); -- id 61
INSERT INTO car_status_log (car_id, changed_at, status)
VALUES (61, '2026-03-01 09:00:00', 'AVAILABLE'), (61, '2026-10-01 09:00:00', 'SOLD');

INSERT INTO damage_report (contract_id, user_id, date, finished) VALUES (143, 5, '2026-12-04', FALSE); -- id 97, ikke færdig
INSERT INTO damage (damage_report_id, description, repair_cost)
VALUES (97, 'Plet på bagsæde', 600.00), (97, 'Ridse i bagklap', 1200.00);
