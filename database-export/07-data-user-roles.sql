-- User Roles Data Export (Sample of key roles)
-- Generated: 2025-11-11

INSERT INTO user_roles (id, user_id, role, created_at) VALUES
-- Admin
('467316b8-baea-4313-aef4-4b9498ed927e', '684336f1-f571-41d0-909e-06096c74c680', 'admin', '2025-10-02 20:20:40.241449+00'),

-- Elite Members (sample)
('752dda00-19d4-42d6-b975-1a5fc66bba8b', '40d0ddcc-b5e2-4966-9e52-dd3cec4c1213', 'elite_member', '2025-10-03 19:52:13.634556+00'),
('55e94f69-e3e4-4b21-9e58-7c18bb5cda41', '6c4562bb-482d-4163-b74d-b8846f42b9b2', 'elite_member', '2025-10-04 20:46:10.467721+00'),
('742272ac-8554-43e2-b4e8-af4febc7937e', 'efc68c46-c8a9-479e-92e7-304108cc3c21', 'elite_member', '2025-10-04 20:56:03.442802+00'),
('5da223fb-6d7c-4ddb-bc4e-dfe4cb5cb69f', '83b2b439-e5a9-42b5-ad3e-4a8bbadbb0ae', 'elite_member', '2025-10-04 23:34:38.240369+00'),
('4a066175-bad3-4e2b-a696-e6277160f356', 'ebc8cde0-bf37-46d0-b902-6e7756b6de7f', 'elite_member', '2025-10-05 03:24:18.366473+00'),

-- Regular Users (sample)
('2159fdf2-1b44-469a-bd13-e9943932dd50', 'ec30dc39-06d3-4e59-bd97-9951c1ebcd9d', 'user', '2025-10-02 22:51:44.928345+00'),
('3d2efc48-9c41-4fc7-a582-d3d26286f493', '7bffb30c-074c-4956-9ba7-b27e67a13c77', 'user', '2025-10-02 23:05:07.482504+00'),
('04a9f01f-6586-4858-a2e2-d1558c0ca136', '62f27aac-74df-440f-8c19-0dfc675790bf', 'user', '2025-10-02 23:11:24.735374+00'),
('38a06ba5-d552-47fa-ac41-3fc41dbfe00b', '952b2fb6-1f49-4e55-a780-031d7db3a5f7', 'user', '2025-10-02 23:43:08.309262+00');

-- NOTE: This shows ~15 of 1,450+ total role assignments
-- Full export available via Python script
