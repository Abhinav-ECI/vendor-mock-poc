import streamlit as st
import pandas as pd
import json
from datetime import datetime, timedelta
from uuid import uuid4

VENDORS = ['collisionlink', 'partstrader', 'ccc', 'opra', 'repairlink', 'partsbridge']

STATUSES = ['Received', 'Opened', 'Acknowledged', 'Fulfilled', 'Closed']
SLA_WINDOWS = [15, 30, 60]
SALESPEOPLE = [
    'M. Ferreira', 'J. Nakamura', 'A. Bennett', 'R. Solis', 'T. Whitfield',
    'K. Osei', 'D. Park', 'L. Marchetti', 'S. Iverson', 'C. Duran'
]
MAKES = ['Ford', 'Chevrolet', 'Toyota', 'GMC', 'RAM', 'Honda', 'Nissan', 'Subaru']
PART_NAMES = [
    'Front Bumper Cover', 'Radiator Support', 'Headlamp Assembly', 'Fender LH',
    'Hood Panel', 'Door Shell RH', 'Grille Assembly', 'Quarter Panel',
    'Tail Lamp Assembly', 'Brake Rotor Set', 'Alternator', 'Control Arm'
]
CITIES = ['Salt Lake City, UT', 'Boise, ID', 'Denver, CO', 'Billings, MT', 'Portland, OR', 'Reno, NV', 'Cheyenne, WY']


def seeded_random(seed):
    s = seed
    def rand():
        nonlocal s
        s = (s * 9301 + 49297) % 233280
        return s / 233280.0
    return rand


def pick(rand, arr):
    return arr[int(rand() * len(arr))]


def vendor_display_name(vendor):
    names = {
        'collisionlink': 'CollisionLink',
        'partstrader': 'PartsTrader',
        'ccc': 'CCC Intelligent Solutions',
        'opra': 'OPRA',
        'repairlink': 'RepairLink',
        'partsbridge': 'PartsBridge',
    }
    return names.get(vendor, vendor)


def generate_records_for_vendor(vendor, count=22):
    seed = VENDORS.index(vendor) * 1000 + 7
    rand = seeded_random(seed + 1)
    records = []
    now = datetime.utcnow()

    for i in range(count):
        created_minutes_ago = int(rand() * 240)
        created_at = now - timedelta(minutes=created_minutes_ago)

        sla = pick(rand, SLA_WINDOWS)
        status = pick(rand, STATUSES)
        is_order = rand() > 0.45

        age_minutes = created_minutes_ago
        sla_breached = (status not in ('Fulfilled', 'Closed')) and (age_minutes > sla)

        acknowledged_minutes = int(rand() * max(age_minutes, 1))
        fulfilled_minutes = (acknowledged_minutes + int(rand() * 90)) if status in ('Fulfilled', 'Closed') else None

        rec = {
            'id': f"{vendor.upper()[:3]}-{10000 + i}",
            'type': 'Order' if is_order else 'Quote',
            'vendor': vendor,
            'vendorDisplayName': vendor_display_name(vendor),
            'status': status,
            'slaWindowMinutes': sla,
            'ageMinutes': age_minutes,
            'slaBreached': sla_breached,
            'createdAt': created_at.isoformat() + 'Z',
            'createdDate': created_at.date().isoformat(),
            'createdHour': created_at.hour,
            'dayOfWeek': created_at.strftime('%A'),
            'acknowledgedAt': (created_at + timedelta(minutes=acknowledged_minutes)).isoformat() + 'Z',
            'fulfilledAt': (created_at + timedelta(minutes=fulfilled_minutes)).isoformat() + 'Z' if fulfilled_minutes is not None else None,
            'responseTimeMinutes': acknowledged_minutes,
            'fulfillmentTimeMinutes': fulfilled_minutes,
            'salesperson': pick(rand, SALESPEOPLE),
            'vehicleMake': pick(rand, MAKES),
            'vin': f"1{vendor[0].upper()}{int(rand() * 900000000 + 100000000)}",
            'partDescription': pick(rand, PART_NAMES),
            'destination': pick(rand, CITIES),
            'amount': round((rand() * 1400 + 60) * 100) / 100,
        }
        records.append(rec)

    records.sort(key=lambda r: r['createdAt'], reverse=True)
    return records


if 'tokens' not in st.session_state:
    st.session_state['tokens'] = {}

if 'datasets' not in st.session_state:
    st.session_state['datasets'] = {v: generate_records_for_vendor(v) for v in VENDORS}


def landing():
    st.title('Mock Vendor Portals — Streamlit POC')
    st.write('Local mock of vendor portals for dashboard/ingestion testing. Click a portal to open its login screen.')

    cols = st.columns(3)
    for idx, v in enumerate(VENDORS):
        col = cols[idx % 3]
        with col:
            st.markdown(f"### {vendor_display_name(v)}")
            if st.button(f'Open {vendor_display_name(v)}', key=f'open_{v}'):
                st.session_state['selected_vendor'] = v


def login_view(vendor):
    st.header(f"{vendor_display_name(vendor)} — Login")
    username = st.text_input('Username')
    password = st.text_input('Password', type='password')
    if st.button('Login'):
        if username.strip() and password.strip():
            token = uuid4().hex
            st.session_state['tokens'][vendor] = {'token': token, 'username': username, 'createdAt': datetime.utcnow().isoformat() + 'Z'}
            st.success('Logged in')
            st.experimental_rerun()
        else:
            st.error('Please enter non-empty username and password')


def dashboard_view(vendor):
    st.header(f"{vendor_display_name(vendor)} — Dashboard")
    sess = st.session_state['tokens'].get(vendor)
    if not sess:
        st.warning('Not logged in — please log in to view full data.')
        if st.button('Go to login'):
            st.session_state['view'] = 'login'
            st.experimental_rerun()
        return

    st.write(f"Signed in as **{sess['username']}** — token: `{sess['token']}`")
    records = st.session_state['datasets'][vendor]
    df = pd.DataFrame(records)
    st.dataframe(df)

    st.download_button('Download JSON', data=json.dumps({'vendor': vendor, 'records': records}, indent=2), file_name=f'{vendor}_records.json', mime='application/json')
    st.markdown('**Schema sample (first 3 records):**')
    st.json(records[:3])


def main():
    st.sidebar.title('Navigation')
    view = st.sidebar.selectbox('View', ['Landing', 'Portal'], index=0)
    if 'selected_vendor' not in st.session_state:
        st.session_state['selected_vendor'] = None
    if view == 'Landing':
        landing()
    else:
        vendor = st.sidebar.selectbox('Select vendor', [''] + VENDORS)
        if vendor:
            st.session_state['selected_vendor'] = vendor
            tab = st.sidebar.radio('Page', ['Login', 'Dashboard'])
            if tab == 'Login':
                login_view(vendor)
            else:
                dashboard_view(vendor)


if __name__ == '__main__':
    main()
