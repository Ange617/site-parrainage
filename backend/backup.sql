--
-- PostgreSQL database dump
--

\restrict 0Z9Vu4PJmcK6DUegPiiFDRzF1MPa5BwZvhiN3PyY00YNOMSxxSdeGkvrNsNjPzd

-- Dumped from database version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: admins; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admins (
    id integer NOT NULL,
    nom character varying(100) NOT NULL,
    email character varying(150) NOT NULL,
    mot_de_passe_hash character varying(255) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: admins_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.admins_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: admins_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.admins_id_seq OWNED BY public.admins.id;


--
-- Name: parametres_evenement; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.parametres_evenement (
    id integer NOT NULL,
    edition character varying(20) DEFAULT '2026-2027'::character varying NOT NULL,
    statut_tirage character varying(30) DEFAULT 'non_effectue'::character varying NOT NULL,
    resultats_publies boolean DEFAULT false NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT parametres_evenement_id_check CHECK ((id = 1)),
    CONSTRAINT parametres_evenement_statut_tirage_check CHECK (((statut_tirage)::text = ANY ((ARRAY['non_effectue'::character varying, 'brouillon'::character varying, 'verrouille'::character varying])::text[])))
);


--
-- Name: participants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.participants (
    id integer NOT NULL,
    nom character varying(100) NOT NULL,
    prenom character varying(100) NOT NULL,
    niveau smallint NOT NULL,
    specialite character varying(150),
    email character varying(150),
    telephone character varying(50),
    photo_url text,
    presentation text,
    est_valide boolean DEFAULT false NOT NULL,
    parrain_id integer,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    date_naissance date,
    CONSTRAINT chk_n1_sans_specialite CHECK (((niveau = 2) OR (specialite IS NULL))),
    CONSTRAINT chk_n2_sans_parrain CHECK (((niveau = 1) OR (parrain_id IS NULL))),
    CONSTRAINT participants_niveau_check CHECK ((niveau = ANY (ARRAY[1, 2])))
);


--
-- Name: participants_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.participants_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: participants_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.participants_id_seq OWNED BY public.participants.id;


--
-- Name: admins id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admins ALTER COLUMN id SET DEFAULT nextval('public.admins_id_seq'::regclass);


--
-- Name: participants id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.participants ALTER COLUMN id SET DEFAULT nextval('public.participants_id_seq'::regclass);


--
-- Data for Name: admins; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.admins (id, nom, email, mot_de_passe_hash, created_at) FROM stdin;
1	Administrateur GID	admin@gid-connect.cm	$2b$10$CYdJ/KjE.tVfNcLBuQmqbeCBJorPKEltGMq.KIFDyu.N1XsMUpNbe	2026-11-26 09:21:53.71623
\.


--
-- Data for Name: parametres_evenement; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.parametres_evenement (id, edition, statut_tirage, resultats_publies, updated_at) FROM stdin;
1	2026-2027	non_effectue	f	2026-11-26 17:40:56.37
\.


--
-- Data for Name: participants; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.participants (id, nom, prenom, niveau, specialite, email, telephone, photo_url, presentation, est_valide, parrain_id, created_at, date_naissance) FROM stdin;
\.


--
-- Name: admins_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.admins_id_seq', 1, true);


--
-- Name: participants_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.participants_id_seq', 1, false);


--
-- Name: admins admins_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admins
    ADD CONSTRAINT admins_email_key UNIQUE (email);


--
-- Name: admins admins_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admins
    ADD CONSTRAINT admins_pkey PRIMARY KEY (id);


--
-- Name: parametres_evenement parametres_evenement_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parametres_evenement
    ADD CONSTRAINT parametres_evenement_pkey PRIMARY KEY (id);


--
-- Name: participants participants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.participants
    ADD CONSTRAINT participants_pkey PRIMARY KEY (id);


--
-- Name: participants participants_parrain_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.participants
    ADD CONSTRAINT participants_parrain_id_fkey FOREIGN KEY (parrain_id) REFERENCES public.participants(id) ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--

\unrestrict 0Z9Vu4PJmcK6DUegPiiFDRzF1MPa5BwZvhiN3PyY00YNOMSxxSdeGkvrNsNjPzd

