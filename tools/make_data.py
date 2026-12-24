#!/usr/bin/env python3
"""Builds src/assets/counselors.json from the outreach-candidates sheet
(snapshot read 2026-12-23; insurer directories checked Nov 28-29, 2026).

Only practice-level, publicly listed details are published:
name, office address, phone, website, what the practice says about CBT and
new clients, and which insurer directories listed it. Individual clinician
names and email addresses stay in the tracker and are not published.
"""
import json, pathlib

# id: (lat, lng) from the US Census geocoder, Public_AR_Current benchmark
GEO = {2:(47.66536,-117.42671),3:(47.65464,-117.40626),4:(47.66856,-117.421),6:(47.65,-117.4044),
10:(47.64929,-117.4224),12:(47.744,-117.39812),14:(47.65667,-117.41623),16:(46.22255,-119.23118),
17:(46.22255,-119.23118),18:(46.22255,-119.23118),19:(46.22311,-119.23043),20:(46.21622,-119.22271),
21:(46.08,-118.30219),22:(46.24573,-119.29842),23:(46.60245,-120.50458),24:(46.60611,-120.45639),
25:(46.59459,-120.52495),26:(46.6198,-120.55798),27:(46.58697,-120.56181),28:(46.59812,-120.57593),
29:(47.42424,-120.31277),31:(47.42423,-120.311),32:(47.41879,-120.30528),33:(47.42424,-120.31277),
34:(47.47092,-120.33421),35:(46.72995,-117.17995),36:(46.71741,-117.16502),37:(46.72412,-117.18566),
39:(46.7300,-117.1830),  # geocoder matched a W Main St in Palouse; placed on W Main St, Pullman by hand
41:(46.73001,-117.18147),42:(46.73079,-117.17746),43:(46.06576,-118.33874),
45:(47.00309,-120.58235),46:(46.99659,-120.54761),47:(47.00181,-120.57841),48:(47.00416,-120.58553),
49:(46.99556,-120.54714),51:(47.31536,-119.54725),52:(47.42027,-120.31598),53:(47.43116,-120.32009),
54:(47.42403,-120.30702),55:(47.4314,-120.3187),56:(47.42424,-120.31277),58:(47.41617,-120.2828),
59:(47.59719,-120.64828),60:(46.99539,-120.54947),61:(46.9966,-120.54744),62:(46.99443,-120.54574),
63:(46.98463,-120.54083),64:(47.19594,-120.94011)}

S, T, W, Y, N, P, E, M = ("Spokane area","Tri-Cities","Walla Walla","Yakima","Wenatchee area",
                          "Pullman and the Palouse","Ellensburg and Kittitas County","Moses Lake and Ephrata")
ST, UN = "stated", "unconfirmed"
# (id, name, region, city, address, phone, website, cbt level, cbt text, new clients (True/None),
#  insurers "RMCK" subset, kind, public note)
ROWS = [
(2,"Revive Counseling Spokane",S,"Spokane","901 N Monroe St #200, Spokane 99201","509-413-2950","revivespokane.com",ST,"Has a dedicated CBT page",True,"RMC","Group practice","Also treats addiction."),
(3,"Life Directions Counseling",S,"Spokane","323 E 2nd Ave Ste 201, Spokane 99202","509-934-0178","lifedirectionscounseling.com",ST,"Has a dedicated CBT page",None,"RMCK","Group practice",""),
(4,"Awasha Counseling, PLLC",S,"Spokane","1212 N Howard St, Spokane 99201","509-778-6878","awashacounseling.com",ST,"Says it specializes in CBT and EMDR",True,"RMCK","Private practice","Contact form on the website."),
(5,"Renewed Stories Counseling",S,"Spokane","","509-202-7901","renewedstories.com",ST,"Lists trauma-focused CBT",None,"","Private practice",""),
(6,"Mental Health and Wellness of Spokane",S,"Spokane","405 E Hartson Ave, Spokane 99202","509-732-9628","kelly-murphy405.clientsecure.me",ST,"Lists CBT as an approach",True,"CK","Private practice","Also offers family and play therapy."),
(7,"Imagine Counseling Spokane",S,"Spokane (telehealth only)","","509-822-3709","imaginecounselingspokane.com",ST,"Lists CBT and DBT",True,"RMCK","Telehealth practice","Phone or video sessions only. Its site lists a self-pay rate."),
(9,"Midtown Counseling & Wellness",S,"Spokane","","","laurenkochphd.com",ST,"Lists ACT, CBT and prolonged exposure",None,"","Private practice",""),
(10,"Center for Family Development",S,"Spokane","705 W 7th Ave Ste B, Spokane 99204","509-744-1117","cffdspokane.com",ST,"Team uses CBT and DBT",None,"RMCK","Group practice","More than one Spokane office."),
(11,"Spokane Counseling Hub",S,"Spokane","","509-418-2980","spokanecounselinghub.com",UN,"",True,"","Group practice",""),
(12,"Inland Therapy Collective",S,"North Spokane","775 E Holland Ave Suite 102, Spokane 99218","509-223-2032","inlandtherapycollective.com",UN,"",True,"R","Group practice","Relationship and trauma focus."),
(14,"Magnolia Counseling PLLC",S,"Spokane","308 W 1st Ave Suite 310, Spokane 99201","509-724-0647","magnoliacounseling-wa.clientsecure.me",UN,"",True,"K","Private practice",""),
(15,"Unearth & Rebirth Counseling",S,"Spokane","","509-850-0863","unearthrebirth.org",UN,"",True,"","Private practice","Describes itself as trauma-informed."),
(16,"Chastain Counseling, LLC",T,"Kennewick","1030 N Center Pkwy, Kennewick 99336","509-531-6698","counselingtricities.com",UN,"",None,"","Private practice","Trauma, PTSD and grief."),
(17,"Cynthia Benson Therapy",T,"Kennewick","1030 N Center Pkwy, Kennewick 99336","509-579-0202","cynthiabenson.com",UN,"",None,"","Private practice","Adults and couples. Telehealth across Washington."),
(18,"Resilience Therapy, LLC",T,"Kennewick","1030 N Center Pkwy Ste 319, Kennewick 99336","509-416-5091","resilience-therapy.org",UN,"",None,"R","Private practice",""),
(19,"Finch Counseling and Consultation",T,"Kennewick","8121 W Quinault Ave Ste F202, Kennewick 99336","509-800-7001","finchcounseling.com",UN,"",None,"C","Private practice",""),
(20,"Ascencio Counseling & Social Services",T,"Kennewick","7401 W Hood Pl Suite 117, Kennewick 99336","509-596-6230","ascenciocounseling.clientsecure.me",UN,"",None,"MC","Private practice","Kennewick and Richland."),
(21,"Emmaus Counseling Center",W,"Walla Walla","2330 Eastgate St Suite 105, Walla Walla 99362","509-876-4009","emmauscounseling.org",ST,"Lists CBT for at least one clinician",None,"RK","Group practice","Christian-based. Also has a Tri-Cities office: 509-946-1430."),
(22,"One Kingdom",T,"Richland","1950 Keene Rd Bldg H, Richland 99352","","onekingdom.us",ST,"Names CBT among its approaches",None,"","Private practice","Its site says it bills major insurers but is not contracted with any."),
(23,"Blair Counseling LLC",Y,"Yakima","6 S 2nd St Suite 200, Yakima 98901","509-480-9115","jeffblaircounseling.com",ST,"Lists trauma-focused CBT, ACT and EMDR",None,"","Private practice",""),
(24,"Yakima Valley Family Counseling",Y,"Yakima","111 University Pkwy Suite 103, Yakima 98901","509-969-0966","yakimafamilycounseling.com",ST,"Lists trauma-focused CBT",None,"","Group practice","Serves Yakima, Benton, Kittitas, Walla Walla and Franklin counties."),
(25,"Kimberly Lunning & Associates, PS",Y,"Yakima","307 S 12th Ave Suite 21, Yakima 98902","","klandassociates.com",ST,"Lists CBT and DBT",None,"K","Group practice","Works with people with disabilities and older adults."),
(26,"Good Talk Counseling Services",Y,"Yakima","1200 Chesterley Dr Suite 112, Yakima 98902","509-255-7396","goodtalkcs.com",ST,"Lists CBT as an approach",None,"RM","Private practice",""),
(27,"Center for Counseling & Psychotherapy",Y,"Yakima","1015 S 40th Ave Suite 21-23, Yakima 98908","","ccpcare.com",ST,"Lists CBT, DBT, CPT and EMDR",None,"RC","Group practice",""),
(28,"Diana Tellez Counseling PLLC",Y,"Yakima","120 N 50th Ave Ste B, Yakima 98908","","",ST,"Lists CBT and ACT",None,"","Private practice","Spanish spoken. No website found; search the practice name."),
(29,"Reed Therapy",N,"Wenatchee","200 Palouse St Suite 201-7, Wenatchee 98801","866-967-4325","reedtherapy.com",ST,"Has a dedicated CBT page",None,"","Group practice","The phone number is toll-free and may not be the local office."),
(30,"James Waggoner, MA, CMHS, LMHC",N,"Wenatchee","","","james-waggoner.clientsecure.me",ST,"Lists CBT as an approach",None,"","Private practice",""),
(31,"Strength of Life Counseling Services",N,"Wenatchee","37 S Wenatchee Ave Suite F, Wenatchee 98801","509-888-4866","strengthoflife.org",UN,"",None,"R","Private practice",""),
(32,"Shipowick-Smith Counseling LLC",N,"Wenatchee","11 Spokane St Suite 100, Wenatchee 98801","509-667-0679","shipowickcounseling.com",UN,"",None,"R","Group practice",""),
(33,"PsychRenew Counseling",N,"Wenatchee","200 Palouse St, Wenatchee 98801","509-293-5336","psychrenewcounseling.com",ST,"Lists CBT and trauma-focused CBT",None,"","Private practice","Anxiety; children and teens."),
(34,"Fusion Counseling Services",N,"Wenatchee","123 Ohme Garden Rd Suite A4, Wenatchee 98801","","fusioncounselingservices.com",ST,"CBT listed in a directory profile",None,"","Private practice","Adolescent focus."),
(35,"Clarity of Mind Counseling",P,"Pullman","165 NE Kamiaken St Suite 204, Pullman 99163","208-553-5073","",ST,"Lists CBT, trauma-focused CBT and ACT",None,"","Private practice","Prefers text or email to a phone call."),
(36,"Casa Counseling",P,"Pullman","1256 SE Bishop Blvd, Pullman 99163","509-631-8363","casa-counseling.com",ST,"Lists CBT, ACT and EMDR",None,"K","Private practice","Trauma focus."),
(37,"Paradise Creek Counseling and Consulting",P,"Pullman","727 S Grand Ave, Pullman 99163","208-882-2566","paradisecreekcounseling.com",UN,"",None,"RK","Group practice","Also has an office in Moscow, Idaho."),
(38,"Phoenix Rising Counseling Services",P,"Pullman","","509-432-6510","counselingbyphoenixrising.com",UN,"",None,"","Private practice","Licensed in Washington and Idaho."),
(39,"Downtown Counseling Group, LLC",P,"Pullman","102 W Main St Suite 5, Pullman 99163","509-339-6164","downtowncounselinggroup.com",UN,"",None,"R","Group practice",""),
(41,"Sesnon Counseling Services",P,"Pullman","130 N Grand Ave #4, Pullman 99163","509-255-3935","sesnoncounselingservices.com",UN,"",None,"","Private practice",""),
(42,"Palouse River Counseling",P,"Pullman","340 NE Maple St, Pullman 99163","509-334-1133","palouserivercounseling.org",UN,"",None,"RMCK","Community agency",""),
(43,"New Pulse Counseling",W,"Walla Walla","5 W Alder St Ste 315, Walla Walla 99362","509-240-9546","newpulsecounseling.com",UN,"",None,"R","Private practice",""),
(44,"Walla Walla Clinic, behavioral health",W,"Walla Walla","","509-525-3720","wallawallaclinic.com",ST,"Lists CBT for anxiety, and DBT",None,"RC","Clinic","Choose option 3 on the phone menu."),
(45,"Willow Glen Counseling",E,"Ellensburg","2302 W Dolarway Rd Ste 2, Ellensburg 98926","509-730-2291","willowglencounseling.com",ST,"Lists CBT and CBT for insomnia",None,"","Private practice","Telehealth across Washington."),
(46,"DeFranco Counseling",E,"Ellensburg","119 W 5th Ave Suite 203, Ellensburg 98926","509-859-6820","defrancocounseling.com",ST,"Lists CBT, mindfulness and EMDR",None,"","Private practice",""),
(47,"Valley Psychological Services",E,"Ellensburg","2109 W Dolarway Rd, Ellensburg 98926","509-968-5086","valley-psych.com",ST,"Lists CBT, ACT and DBT",None,"RK","Group practice",""),
(48,"Stillwater Counseling Services, LLC",E,"Ellensburg","1206 N Dolarway Rd Suite 203, Ellensburg 98926","509-925-1840","stillwatercounselingservices.com",ST,"Lists CBT",None,"R","Private practice",""),
(49,"Wendy Keller, PLLC",E,"Ellensburg","103 E 4th Ave #206, Ellensburg 98926","509-505-0996","wendykeller.clientsecure.me",UN,"",None,"","Private practice",""),
(50,"Tricia Cunningham Counseling",M,"Moses Lake","","509-760-7226","triciacunninghamcounseling.com",UN,"",None,"","Private practice",""),
(51,"Basin Counseling Inc",M,"Ephrata","200 Nat Washington Way, Ephrata 98823","509-764-7474","basincounseling.com",UN,"",None,"RC","Group practice","Also has a Moses Lake office."),
(52,"Columbia Valley Community Health, behavioral health",N,"Wenatchee","504 Orondo Ave Ste A, Wenatchee 98801","509-662-1269","",UN,"",None,"RC","Community health center","Also in East Wenatchee."),
(53,"Confluence Health Behavioral Health",N,"Wenatchee","630 N Chelan Ave Ste B7, Wenatchee 98801","509-436-4104","",UN,"",None,"RC","Hospital-system clinic",""),
(54,"Catholic Charities, Wenatchee",N,"Wenatchee","145 S Worthen St, Wenatchee 98801","509-662-6761","",UN,"",None,"C","Community agency",""),
(55,"Columbia Counseling 607",N,"Wenatchee","610 N Mission St Ste 6, Wenatchee 98801","509-888-4404","",UN,"",None,"RC","Private practice",""),
(56,"Toward the Within Counseling",N,"Wenatchee","200 Palouse St Ste 201-1, Wenatchee 98801","425-368-9397","",UN,"",None,"CK","Private practice",""),
(58,"Out of the Miry Clay Counseling Services",N,"East Wenatchee","464 7th St NE, East Wenatchee 98802","509-888-0897","",ST,"CBT-focused, per a directory profile",None,"C","Private practice","Christian counseling."),
(59,"Peaks and Valleys Healing",N,"Leavenworth","11779 US Highway 2, Leavenworth 98826","509-508-1256","",UN,"",None,"C","Private practice",""),
(60,"Comprehensive Healthcare",E,"Ellensburg","220 W 4th Ave, Ellensburg 98926","509-925-9861","",UN,"",None,"RC","Community agency","Community mental health agency."),
(61,"Finding Home Counseling and Training",E,"Ellensburg","105 W 5th Ave Ste 104, Ellensburg 98926","425-891-2695","",UN,"",None,"RC","Private practice",""),
(62,"MERIT Resource Services, Ellensburg",E,"Ellensburg","200 E 3rd Ave, Ellensburg 98926","509-925-9821","meritresources.org",ST,"Lists CBT on its regional pages",None,"C","Community agency","Also treats substance use. English and Spanish."),
(63,"Community Health of Central Washington",E,"Ellensburg","521 E Mountain View Ave, Ellensburg 98926","509-962-1414","",UN,"",None,"RC","Community health center",""),
(64,"Swiftwater Counseling LLC",E,"Cle Elum","116 N Oakes Ave Ste A2, Cle Elum 98922","509-961-0547","",UN,"",None,"C","Private practice",""),
]

# Held back from the public list until checked (reason kept for the handoff notes)
HELD = {
 8:"Spokane Psychology & Neuropsychology: contact details look stale",
 13:"Be Seen Counseling: three different addresses across sources",
 40:"LifeSpan Counseling (Pullman): listing is several years old",
 57:"Illumination Counseling (Wenatchee): only address on file looks residential",
}

INS = {"R":"regence","M":"molina","C":"chpw","K":"kaiser"}
seen = {}
out = []
for (i,name,region,city,addr,phone,web,lvl,cbt,newc,ins,kind,note) in ROWS:
    lat = lng = None
    if i in GEO and addr:
        lat, lng = GEO[i]
        k = (lat, lng)
        n = seen.get(k, 0); seen[k] = n + 1
        if n:  # several practices share a building: fan the pins out a few metres
            lat = round(lat + 0.00022 * n, 5); lng = round(lng + 0.00030 * n, 5)
    out.append({"id":i,"name":name,"region":region,"city":city,"address":addr,"phone":phone,
                "web":web,"cbt":lvl,"cbtNote":cbt,"newClients":bool(newc),
                "ins":[INS[c] for c in ins],"kind":kind,"note":note,"lat":lat,"lng":lng})

out.sort(key=lambda r:(r["region"], r["name"].lower()))
meta = {"compiled":"November 2026","insurersChecked":"November 28 and 29, 2026",
        "count":len(out),"pinned":sum(1 for r in out if r["lat"]),"held":HELD}
dst = pathlib.Path(__file__).resolve().parent.parent/"src"/"assets"/"counselors.json"
dst.write_text(json.dumps({"meta":meta,"practices":out}, ensure_ascii=False, separators=(",",":")))
print(meta["count"], "practices;", meta["pinned"], "with pins;", dst.stat().st_size, "bytes")
from collections import Counter
print(Counter(r["region"] for r in out)); print(Counter(r["cbt"] for r in out))
